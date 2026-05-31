import type {
  LLMProvider,
  StructuredCallParams,
  StructuredCallResult,
} from "../types";
import { estimateTokens } from "../cost";

/**
 * Mock provider: zero-dependency, no-network fallback used when NO API key is
 * configured. It returns deterministic, schema-shaped sample data derived from
 * the JSON Schema itself, so the UI is fully explorable with zero setup and
 * the validation pipeline still runs end-to-end.
 *
 * It does NOT call any model. It synthesises a plausible value for every
 * property in the schema by type, lightly seeded by the input text so the
 * output feels responsive.
 */
export function createMockProvider(): LLMProvider {
  return {
    name: "mock",
    model: "mock-extractor-v1",
    async callStructured(
      params: StructuredCallParams,
    ): Promise<StructuredCallResult> {
      const data = synthesize(params.jsonSchema, params.user, "");
      return {
        data,
        model: "mock-extractor-v1",
        usage: {
          inputTokens: estimateTokens(params.system + params.user),
          outputTokens: estimateTokens(JSON.stringify(data)),
        },
      };
    },
  };
}

/** Recursively build a value that satisfies a JSON Schema node. */
function synthesize(node: any, text: string, key: string): unknown {
  if (!node || typeof node !== "object") return null;

  // enums -> first option
  if (Array.isArray(node.enum) && node.enum.length) return node.enum[0];

  // unions / nullable (zod emits anyOf with a "null" type)
  if (Array.isArray(node.anyOf)) {
    const nonNull = node.anyOf.find((s: any) => s.type !== "null");
    return nonNull ? synthesize(nonNull, text, key) : null;
  }

  const type = Array.isArray(node.type) ? node.type[0] : node.type;

  switch (type) {
    case "object": {
      const out: Record<string, unknown> = {};
      const props = node.properties ?? {};
      for (const [propKey, propSchema] of Object.entries(props)) {
        out[propKey] = synthesize(propSchema, text, propKey);
      }
      return out;
    }
    case "array": {
      const itemSchema = node.items ?? {};
      // Emit a couple of items to make the demo output feel real.
      return [
        synthesize(itemSchema, text, key),
        synthesize(itemSchema, text, key),
      ];
    }
    case "number":
    case "integer":
      return mockNumber(key);
    case "boolean":
      return true;
    case "null":
      return null;
    case "string":
    default:
      return mockString(key, text);
  }
}

function mockNumber(key: string): number {
  const k = key.toLowerCase();
  if (k.includes("quantity")) return 2;
  if (k.includes("min")) return 120000;
  if (k.includes("max")) return 160000;
  if (k.includes("tax")) return 174.68;
  if (k.includes("total") || k.includes("amount")) return 2229.68;
  if (k.includes("price") || k.includes("sub")) return 480;
  return 0;
}

function mockString(key: string, text: string): string {
  const k = key.toLowerCase();
  const firstLine = text.split("\n").find((l) => l.trim().length > 0) ?? "";
  if (k.includes("email")) return "sample.contact@example.com";
  if (k.includes("phone")) return "+1 (415) 555-0188";
  if (k.includes("currency")) return "USD";
  if (k === "issuedate" || k.includes("date")) return "2024-03-04";
  if (k.includes("invoicenumber")) return "INV-2024-0912";
  if (k.includes("website") || k.includes("linkedin"))
    return "https://example.com";
  if (k.includes("summary"))
    return "Customer reports a billing/account issue and is frustrated.";
  if (k.includes("reply") || k.includes("suggested"))
    return "Thanks for flagging this — we're looking into it right away and will update you shortly.";
  if (k.includes("title") || k.includes("name"))
    return firstLine.slice(0, 60) || "Sample Value (mock mode)";
  if (k.includes("company")) return "Example Co.";
  if (k.includes("description")) return "Sample line item";
  if (k.includes("location")) return "Remote, US";
  return "Sample value (mock mode — no API key configured)";
}
