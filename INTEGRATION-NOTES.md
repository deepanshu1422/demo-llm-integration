# Integration Notes

How I'd take this from a demo to something running inside your stack. This is the
consultative layer — the decisions that separate "it worked once in a notebook"
from "it processes 50k documents a day without paging anyone."

---

## 1. Integration patterns

The core (`lib/extract.ts`) is a pure function: `(schemaKey, text) → ExtractResult`.
The Next.js route is just one transport. The same function drops into any of these.

### a) Synchronous API (what's shipped here)
- **Use when:** a human is waiting (in-product "extract this"), latency < ~3s,
  volume is moderate.
- **Notes:** keep it on Node runtime (already configured) so we get full token
  usage objects back. Put it behind auth + per-tenant rate limiting.

### b) Webhook / event-driven
- **Use when:** documents arrive from another system (email-in, file upload,
  CRM event).
- **Shape:** `POST /webhook` receives the raw payload → enqueue → respond `202`
  immediately → process async → `POST` the validated JSON to the client's
  callback URL (or write to their DB/warehouse).
- **Must-haves:** verify inbound signature (HMAC), idempotency key per document
  so retries don't double-charge, dead-letter for permanent failures.

### c) Batch
- **Use when:** "extract these 20k invoices overnight." Not latency-sensitive.
- **Shape:** read from object storage (S3) → fan out with bounded concurrency
  (e.g. `p-limit` at 5–20) → write results + a per-row status manifest.
- **Cost lever:** OpenAI Batch API / Anthropic Message Batches give ~50% off for
  24h-turnaround work. Same schema, same code path — just a different submit/poll
  client behind the `LLMProvider` interface.

### d) Queue (the reliable default for production)
- **Use when:** any non-trivial volume. SQS / Redis (BullMQ) / Postgres-backed
  queue.
- **Why:** decouples ingestion spikes from model rate limits, gives you retries
  with backoff for free, and lets you scale workers independently.
- **Shape:** `enqueue(documentRef)` → worker pulls → `extract()` → on success
  store + emit event; on failure (after retries) → dead-letter + alert.

---

## 2. Reliability & evaluation

**Reliability mechanisms already in the code:**
- Forced tool/function call → the model *must* return the schema shape, not prose.
- Zod validation gate → nothing invalid ever leaves the boundary.
- Validate-and-reprompt loop → validation errors are fed back for self-correction
  (`EXTRACT_MAX_ATTEMPTS`).
- Accumulated token accounting across retries so cost is never under-reported.

**What I'd add for a paying client:**
- **Provider failover & retries:** wrap the provider call in retry-with-jitter for
  429/5xx; optionally fail over OpenAI ↔ Anthropic (the interface already makes
  both interchangeable). Add a per-request timeout + circuit breaker.
- **Confidence / abstention:** add an optional `_meta` field to schemas where the
  model can flag low-confidence fields, so downstream can route those to human
  review instead of silently trusting them.
- **An eval harness — the thing clients actually need to trust this:**
  - A golden set: 30–100 representative documents per schema with hand-labeled
    expected JSON.
  - **Field-level accuracy** (exact match for ids/numbers/dates; normalized match
    for strings), not just "did it return valid JSON."
  - Run on every prompt/model/schema change in CI; block regressions.
  - Track: schema-valid rate, first-attempt success rate, mean retries, cost/doc,
    p50/p95 latency.
- **Observability:** the `llm_cost` structured log line (`lib/cost.ts`) is the seed.
  In production, emit one structured event per extraction (schema, provider, model,
  tokens, cost, attempts, latency, outcome) to Datadog/your warehouse and build
  dashboards + alerts (e.g. alert if first-attempt success rate drops > 5pts).
- **Determinism:** `temperature=0` by default; pin model snapshots (not floating
  aliases) in prod so behavior doesn't shift under you.
- **PII / compliance:** for regulated clients, redact before logging, set zero-data-
  retention with the provider, and keep a field-level audit trail.

---

## 3. Cost engineering

**Levers (most are already wired):**
1. **Right-size the model.** Extraction is not reasoning-heavy — `gpt-4o-mini` /
   `claude-3-5-haiku` handle structured extraction well at a fraction of frontier
   cost. Reserve the big models (via the same interface) for hard documents only.
2. **Prompt caching.** In batch, the system prompt + schema are identical every
   call. The Anthropic provider already marks the system block cacheable
   (`cache_control: ephemeral`) → cached reads bill at ~10% of input. OpenAI caches
   long stable prefixes automatically.
3. **Batch API** for non-urgent volume → ~50% off.
4. **Trim input.** Pre-truncate / pre-segment huge documents to the relevant
   section before sending. Most spend is input tokens.
5. **Cap retries.** The reprompt loop is bounded (`EXTRACT_MAX_ATTEMPTS`) so a
   pathological document can't run up the bill.

**Illustrative unit economics** (using `lib/cost.ts` pricing; a typical
~1-page document ≈ 600 input + 150 output tokens):

| Model | $/doc (no cache) | $ / 10k docs | With caching + batch (rough) |
|---|---|---|---|
| gpt-4o-mini | ~$0.00018 | ~$1.80 | — (auto prefix cache helps) |
| claude-3-5-haiku | ~$0.0011 | ~$11 | ~$5–6 |
| gpt-4o | ~$0.0030 | ~$30 | — |

So a client extracting 100k documents/month lands in the **single-digit to low-tens
of dollars** range on the small models — the integration, reliability, and eval
work is the value, not the inference spend. Pricing constants are easy to refresh
in `lib/cost.ts`; treat the table as directional.

---

## 4. Productionization checklist

- [ ] AuthN/Z + per-tenant rate limits on the route
- [ ] Queue + bounded-concurrency workers (don't hammer provider rate limits)
- [ ] Retry-with-jitter + provider failover behind the `LLMProvider` interface
- [ ] Idempotency keys; dead-letter queue; alerting on DLQ depth
- [ ] Golden-set eval in CI; block field-accuracy regressions
- [ ] Structured per-extraction telemetry → dashboards + budget alerts
- [ ] Pinned model snapshots; prompt/schema versioning
- [ ] PII redaction in logs; zero-retention with provider where required
- [ ] Human-in-the-loop review queue for low-confidence extractions
