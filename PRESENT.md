# PRESENT — how to ship this as a portfolio piece

Everything you need to turn this repo into a live, linkable proof of
production LLM-integration skill. Copy/paste the blocks below.

> The demo runs **publicly with no API key** (pinned to mock mode in
> `vercel.json`), so anyone clicking your link sees the full pipeline —
> schema validation, the re-prompt loop, and per-request cost logging —
> without you exposing a key or paying for inference.

---

## (a) GitHub repo — description + topics

**Repo name:** `ai-data-extractor`

**Description (the one-liner under the repo title):**

> Production-grade LLM data-extraction service: unstructured text → schema-validated JSON via function-calling, with a Zod-driven re-prompt reliability loop, per-request cost logging, and a graceful no-key mock mode. TypeScript / Next.js.

**Topics (paste into the repo's "Topics" field):**

```
llm  openai  anthropic  structured-output  function-calling
json-schema  zod  data-extraction  nextjs  typescript
ai-integration  prompt-engineering  llmops  cost-tracking
```

**README "live demo" badge** (drop near the top of `README.md` once deployed —
replace the URL with your Vercel URL):

```md
[![Live demo](https://img.shields.io/badge/demo-live-7ee2b8?style=flat-square)](https://YOUR-DEPLOY-URL.vercel.app)
```

---

## (b) Portfolio blurb — paste-ready (Toptal / Arc / Upwork)

**Short version (headline / one paragraph):**

> **AI / LLM Integration Engineer.** I build the reliability layer that turns a
> raw LLM call into something you can put on a webhook. Example:
> [AI Data Extractor](https://YOUR-DEPLOY-URL.vercel.app) — a structured
> extraction service that takes unstructured documents (invoices, emails, job
> posts, tickets) and returns JSON *guaranteed* to conform to a schema. It uses
> native function-calling, a Zod schema as the single source of truth (it both
> generates the tool definition and validates the output, so they can't drift),
> an automatic validate-and-reprompt loop that feeds validation errors back to
> the model for self-correction, per-request token/USD cost logging, and a
> provider-agnostic OpenAI/Anthropic client. TypeScript / Next.js.
> Live demo + source linked. (Runs in mock mode with no key so you can try it.)

**Longer version (about / project description field):**

> Most "LLM apps" are a prompt and a hope. The hard part — the part clients
> actually pay for — is reliability, cost control, and integration. This project
> demonstrates all three on a real workflow.
>
> **What it does:** paste any unstructured text, pick a schema, get back clean
> validated JSON — or a clear, structured error explaining why it couldn't.
>
> **How it's built for production:**
> - **Schema is the contract.** One Zod object generates the JSON Schema sent to
>   the model *and* validates the response. They can never drift.
> - **Self-correcting reliability loop.** On a validation failure, the exact Zod
>   errors are fed back into the next prompt so the model fixes its own output.
>   Bounded by a configurable attempt budget so a bad document can't run up cost.
> - **Cost is a first-class metric.** Tokens and USD are accounted per request
>   (accumulated across retries) and emitted as a structured, grep-able log line
>   ready for Datadog / a warehouse.
> - **Provider-agnostic.** A single `LLMProvider` interface; OpenAI, Anthropic,
>   and a no-network mock are interchangeable and selected by env. The Anthropic
>   path also marks the system prompt cacheable for cheap batch reuse.
> - **Graceful degradation + streaming UX.** Works with zero config in mock mode;
>   streams pipeline stages (calling → attempt → validated) over SSE.
>
> Stack: TypeScript, Next.js (App Router), Zod. Deployed on Vercel.
> See `INTEGRATION-NOTES.md` for how I'd wire this into a webhook / batch / queue
> stack and the eval harness I'd add for a paying client.

---

## (c) Loom script — 60–90 seconds

Record at `https://YOUR-DEPLOY-URL.vercel.app` (or `localhost:3000`). Have the
page open with the **invoice** schema and its sample text loaded.

> **[0:00 — frame the problem, 10s]**
> "Most LLM demos return text and hope it's the right shape. The hard part in
> production is guaranteeing structure, recovering when the model gets it wrong,
> and controlling cost. This tool does all three. Let me show you."
>
> **[0:10 — paste → structured JSON, 20s]**
> *(Point at the textarea with the invoice sample.)*
> "Here's a raw invoice — just unstructured text. I pick the `invoice` schema,
> hit Extract." *(Click Extract JSON.)* "And I get back clean JSON: invoice
> number, dates, line items, totals — every field typed and named. That schema
> isn't a separate document; it's a single Zod object that *generates* the tool
> definition sent to the model **and** validates what comes back, so the two can
> never drift."
>
> **[0:30 — schema validation + retry loop, 25s]**
> *(Point at the 'Validation pipeline' log.)*
> "Watch this pipeline log. Every response is validated against the schema. If
> the model returns something off-spec, I don't just blind-retry — I feed the
> exact validation errors back into the next prompt so it self-corrects. You can
> see the attempts here: failed validation → re-prompt → schema-valid. That loop
> is the difference between a demo and something you can put on a webhook."
>
> **[0:55 — cost log, 20s]**
> *(Point at the stats row and the cost-log line at the bottom.)*
> "And cost is first-class. Every request logs tokens in and out and an estimated
> USD figure — accumulated across retries so it's never under-reported — as a
> structured log line you'd ship straight to your observability stack."
>
> **[1:15 — close, 10s]**
> "It's provider-agnostic across OpenAI and Anthropic, and this whole thing is
> running in mock mode with no key so you can try it yourself. Source and live
> link are in the description. That's the reliability layer I build."

---

## (d) Three talking points — proof of production LLM experience

Use these on calls; each is backed by code in this repo.

1. **"The schema is the contract — it can't drift."**
   "I don't maintain a prompt and a validator separately. One Zod object
   (`schemas/index.ts`) generates the JSON Schema I hand the model as a forced
   tool call, and the same object validates the response (`lib/extract.ts`).
   When someone edits the schema, the tool definition and the validation update
   together — there's no class of bug where the prompt and the checker disagree."

2. **"I make the model fix its own mistakes, with a budget."**
   "Forcing a tool call gets you the right *shape*; it doesn't get you the right
   *values*. So on a validation failure I format the exact Zod errors and feed
   them back into the next prompt for self-correction — bounded by
   `EXTRACT_MAX_ATTEMPTS` so a pathological document can't loop and burn money.
   That bounded validate-and-reprompt loop is what makes it safe on a queue."

3. **"Cost and reliability are observable, not vibes."**
   "Token usage is accumulated across every attempt and turned into USD per
   request, then emitted as a structured `llm_cost` log line (`lib/cost.ts`).
   That's the seed of real LLMOps — in production I extend it to one structured
   event per extraction (schema, provider, model, tokens, cost, attempts,
   latency, outcome) feeding dashboards and budget alerts. I also pin model
   snapshots and keep temperature at 0 so behavior doesn't shift under me.
   The whole provider layer is an interface, so failover and the Batch API drop
   in without touching the pipeline (see `INTEGRATION-NOTES.md`)."

---

## (e) Live deploy — click steps

The demo deploys to Vercel in mock mode with **no environment variables to set**
(`vercel.json` pins `LLM_PROVIDER=mock`). Pick one path.

### Option 1 — One command (fastest)

```bash
./DEPLOY.sh            # preview deploy
./DEPLOY.sh prod       # production deploy
```

The script verifies typecheck + build, then runs the Vercel CLI. On first run it
prompts you to log in and link the project (a few enter-keys). The production URL
is printed at the end — that's your portfolio link.

### Option 2 — Vercel dashboard (no CLI)

1. Push this folder to a GitHub repo (`git init && git add . && git commit && git push`).
2. Go to **vercel.com/new** → **Import** the repo.
3. Framework preset auto-detects **Next.js**. Leave everything default.
4. Click **Deploy**. No env vars needed — it runs in mock mode publicly.
5. Copy the `*.vercel.app` URL → that's your live demo link.

### Option 3 — Going live with a real key (optional)

To show *real* model output instead of mock, add ONE of these in
**Vercel → Project → Settings → Environment Variables**, then redeploy, and
**remove the `LLM_PROVIDER=mock` line from `vercel.json`** (or set it to your
provider):

```
OPENAI_API_KEY=sk-...          # or
ANTHROPIC_API_KEY=sk-ant-...
```

For a public portfolio link, **mock mode is recommended** — it shows the full
pipeline to anyone, with zero cost and zero key exposure.
