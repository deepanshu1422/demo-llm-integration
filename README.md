# AI Data Extractor

**Unstructured text in → schema-validated JSON out.** A focused, production-grade
demonstration of integrating LLMs into a real product workflow: structured
output via function-calling, Zod schema validation with an automatic re-prompt
loop, token/cost logging, streaming, and a graceful no-key fallback.

Paste an invoice, an email signature, a job posting, or a support ticket; pick a
schema; get back clean JSON guaranteed to conform to that schema — or a clear
error explaining why it couldn't.

---

## What this demonstrates (the skills clients pay for)

| Skill | Where it lives | What to look at |
|---|---|---|
| **Structured output / tool use** | `lib/providers/openai.ts`, `lib/providers/anthropic.ts` | Forced function/tool call with a JSON Schema as the parameter definition. |
| **Schema validation** | `schemas/index.ts`, `lib/extract.ts` | One Zod schema is the single source of truth — it both *generates* the JSON Schema sent to the model and *validates* the response. |
| **Reliability loop** | `lib/extract.ts` | On validation failure, the exact Zod errors are fed back into the next prompt so the model self-corrects (`EXTRACT_MAX_ATTEMPTS`). |
| **Provider-agnostic design** | `lib/provider.ts`, `lib/types.ts` | A single `LLMProvider` interface; OpenAI / Anthropic / mock are interchangeable, selected by env. |
| **Cost control** | `lib/cost.ts` | Per-call token accounting and USD estimation, logged as structured JSON and surfaced in the UI. |
| **Prompt caching** | `lib/providers/anthropic.ts` | System prompt sent as a cacheable block — same-schema batches reuse it at ~10% input cost. |
| **Streaming UX** | `app/api/extract/route.ts`, `app/components/Extractor.tsx` | SSE stream of pipeline stages (calling → attempt → validated → result). |
| **Graceful degradation** | `lib/providers/mock.ts` | With no API key, a deterministic mock keeps the full pipeline (incl. validation) runnable. |

---

## Run it

```bash
npm install
cp .env.example .env.local   # optional — works with NO key in mock mode
npm run dev                  # http://localhost:3000
```

- **No key?** The app runs in **mock mode**: synthetic-but-schema-valid output,
  so reviewers can explore the whole UI and pipeline with zero setup.
- **With a key?** Put `OPENAI_API_KEY` *or* `ANTHROPIC_API_KEY` in `.env.local`.
  The provider auto-detects; or set `LLM_PROVIDER` explicitly.

Production build:

```bash
npm run build && npm run start
npm run typecheck   # strict TypeScript, no errors
```

---

## API

### `POST /api/extract`

```jsonc
// request
{ "schema": "invoice", "text": "ACME #INV-1 ...", "stream": false }
```

```jsonc
// 200 response (validated)
{
  "ok": true,
  "schema": "invoice",
  "provider": "openai",
  "model": "gpt-4o-mini",
  "data": { /* conforms to the Zod schema */ },
  "attempts": [{ "attempt": 1, "ok": true }],
  "usage": { "inputTokens": 412, "outputTokens": 96 },
  "cost": { "totalCostUsd": 0.000119 },
  "latencyMs": 740
}
```

- `422` if extraction can't produce a valid object within the attempt budget
  (the body still includes `attempts` and the validation `error`).
- `400` for bad input (unknown schema, empty text, malformed JSON).
- `stream: true` returns `text/event-stream` with `status`, `attempt`,
  `result`, and `done` events.

### `GET /api/extract`
Lists available schemas. `GET /api/status` reports the active provider/model
(used by the UI's live/mock badge).

---

## Included schemas

`invoice` · `contact` · `job-posting` · `support-ticket` — each with a realistic
built-in sample (click **Load sample**). Adding a new schema is one Zod object in
`schemas/index.ts`; everything else (JSON Schema generation, validation, UI chip,
API) is automatic.

---

## Deploy it live (mock mode, no key)

```bash
./DEPLOY.sh          # preview deploy → shareable *.vercel.app URL
./DEPLOY.sh prod     # production deploy
```

`vercel.json` pins `LLM_PROVIDER=mock`, so the public deploy works for anyone
with **no API key and no env setup** — the full pipeline (schema validation,
re-prompt loop, cost logging) runs on synthetic-but-validated output. See
**`PRESENT.md`** for the GitHub description + topics, paste-ready portfolio
blurb, a 60–90s Loom script, and one-click deploy steps.

## How to present this on a profile

> **AI/LLM Integration Engineer.** Built a production-grade structured-extraction
> service: unstructured documents → validated JSON via function-calling, with a
> Zod-driven re-prompt reliability loop, provider-agnostic OpenAI/Anthropic
> client, prompt caching, per-request cost tracking, and SSE streaming.
> TypeScript / Next.js App Router.

Talking points for a call (all backed by code in this repo):
- "The schema is the contract — same Zod object generates the tool definition
  *and* validates the output, so the two can never drift."
- "When the model returns something off-spec, I don't just retry blindly — I feed
  the validation errors back so it self-corrects. That's the difference between a
  demo and something you can put on a webhook."
- "Cost is a first-class metric: tokens and USD are logged per request and the
  system prompt is cached for batch workloads." (See `INTEGRATION-NOTES.md`.)

See **`INTEGRATION-NOTES.md`** for wiring into a client stack (webhook / batch /
queue), the evaluation approach, and cost estimates.
