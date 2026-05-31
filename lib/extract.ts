import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import type { SchemaKey } from "@/schemas";
import { SCHEMAS } from "@/schemas";
import { resolveProvider } from "./provider";
import {
  addUsage,
  computeCost,
  logCost,
  type CostBreakdown,
} from "./cost";
import type { ProviderName, TokenUsage } from "./types";

export interface AttemptLog {
  attempt: number;
  ok: boolean;
  /** Validation error summary if this attempt failed. */
  error?: string;
}

export interface ExtractSuccess {
  ok: true;
  schema: SchemaKey;
  provider: ProviderName;
  model: string;
  /** Validated, schema-conformant data. */
  data: unknown;
  attempts: AttemptLog[];
  usage: TokenUsage;
  cost: CostBreakdown;
  latencyMs: number;
}

export interface ExtractFailure {
  ok: false;
  schema: SchemaKey;
  provider: ProviderName;
  model: string;
  error: string;
  attempts: AttemptLog[];
  usage: TokenUsage;
  cost: CostBreakdown;
  latencyMs: number;
}

export type ExtractResult = ExtractSuccess | ExtractFailure;

const BASE_SYSTEM = `You are a precise data-extraction engine. You read unstructured text and return ONLY structured data that conforms exactly to the provided schema.

Rules:
- Extract only what is present or clearly inferable. Do NOT invent facts.
- When a field is optional and absent, use null (never guess).
- Normalise dates to ISO 8601 (YYYY-MM-DD) and numbers to plain numerics (no currency symbols or thousands separators).
- Follow every field description precisely.`;

/**
 * Core extraction with a validate-and-reprompt loop.
 *
 * 1. Generate JSON Schema from the zod schema (single source of truth).
 * 2. Call the provider's native structured-output / tool-calling interface.
 * 3. Validate the response against the SAME zod schema.
 * 4. On failure, re-prompt the model with the exact validation errors so it
 *    can self-correct, up to EXTRACT_MAX_ATTEMPTS.
 *
 * Token usage is accumulated across all attempts and cost is logged.
 */
export async function extract(
  schemaKey: SchemaKey,
  text: string,
): Promise<ExtractResult> {
  const started = Date.now();
  const def = SCHEMAS[schemaKey];
  const zodSchema = def.schema as z.ZodTypeAny;
  const jsonSchema = zodToJsonSchema(zodSchema, {
    target: "openApi3",
    $refStrategy: "none",
  }) as Record<string, unknown>;

  const provider = resolveProvider();
  const maxAttempts = Math.max(
    1,
    Number(process.env.EXTRACT_MAX_ATTEMPTS) || 2,
  );
  const temperature = Number(process.env.EXTRACT_TEMPERATURE) || 0;

  const attempts: AttemptLog[] = [];
  let usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };
  let correction = "";

  for (let i = 1; i <= maxAttempts; i++) {
    const system = correction
      ? `${BASE_SYSTEM}\n\nYour previous output FAILED validation. Fix exactly these problems and return corrected data:\n${correction}`
      : BASE_SYSTEM;

    let raw: unknown;
    try {
      const res = await provider.callStructured({
        system,
        user: text,
        jsonSchema,
        schemaName: schemaKey.replace(/-/g, "_"),
        temperature,
      });
      usage = addUsage(usage, res.usage);
      raw = res.data;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      attempts.push({ attempt: i, ok: false, error: message });
      // Provider/network error: stop, don't burn the retry budget blindly
      // unless we have attempts left AND it might be transient.
      if (i === maxAttempts) {
        return finishFailure(message);
      }
      correction = "";
      continue;
    }

    const parsed = zodSchema.safeParse(raw);
    if (parsed.success) {
      attempts.push({ attempt: i, ok: true });
      return finishSuccess(parsed.data);
    }

    const errSummary = formatZodError(parsed.error);
    attempts.push({ attempt: i, ok: false, error: errSummary });
    correction = errSummary;
  }

  return finishFailure("Exhausted attempts without a valid object.");

  // --- closures capturing accumulated state -------------------------------
  function finishSuccess(data: unknown): ExtractSuccess {
    const cost = computeCost(provider.model, usage);
    logCost(provider.name, provider.model, cost);
    return {
      ok: true,
      schema: schemaKey,
      provider: provider.name,
      model: provider.model,
      data,
      attempts,
      usage,
      cost,
      latencyMs: Date.now() - started,
    };
  }

  function finishFailure(error: string): ExtractFailure {
    const cost = computeCost(provider.model, usage);
    logCost(provider.name, provider.model, cost);
    return {
      ok: false,
      schema: schemaKey,
      provider: provider.name,
      model: provider.model,
      error,
      attempts,
      usage,
      cost,
      latencyMs: Date.now() - started,
    };
  }
}

function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((iss) => {
      const path = iss.path.length ? iss.path.join(".") : "(root)";
      return `- ${path}: ${iss.message}`;
    })
    .join("\n");
}
