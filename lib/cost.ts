import type { ProviderName, TokenUsage } from "./types";

/**
 * Approximate per-million-token USD pricing, used for the cost-logging
 * feature. These are illustrative and easy to update; the point of the demo
 * is to show that cost is tracked and surfaced, not to be a live price feed.
 *
 * Keys are matched by `startsWith` so model aliases / dated snapshots resolve
 * to the right tier (e.g. "gpt-4o-mini-2024-07-18" -> "gpt-4o-mini").
 */
interface Price {
  inputPerM: number;
  outputPerM: number;
}

const PRICES: Record<string, Price> = {
  "gpt-4o-mini": { inputPerM: 0.15, outputPerM: 0.6 },
  "gpt-4o": { inputPerM: 2.5, outputPerM: 10 },
  "gpt-4.1-mini": { inputPerM: 0.4, outputPerM: 1.6 },
  "gpt-4.1": { inputPerM: 2, outputPerM: 8 },
  "claude-3-5-haiku": { inputPerM: 0.8, outputPerM: 4 },
  "claude-3-5-sonnet": { inputPerM: 3, outputPerM: 15 },
  "claude-3-haiku": { inputPerM: 0.25, outputPerM: 1.25 },
};

const FALLBACK: Price = { inputPerM: 1, outputPerM: 4 };

function priceFor(model: string): Price {
  for (const [prefix, price] of Object.entries(PRICES)) {
    if (model.startsWith(prefix)) return price;
  }
  return FALLBACK;
}

export interface CostBreakdown {
  inputTokens: number;
  outputTokens: number;
  inputCostUsd: number;
  outputCostUsd: number;
  totalCostUsd: number;
}

export function computeCost(
  model: string,
  usage: TokenUsage,
): CostBreakdown {
  const price = priceFor(model);
  const inputCostUsd = (usage.inputTokens / 1_000_000) * price.inputPerM;
  const outputCostUsd = (usage.outputTokens / 1_000_000) * price.outputPerM;
  return {
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    inputCostUsd,
    outputCostUsd,
    totalCostUsd: inputCostUsd + outputCostUsd,
  };
}

export function addUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
  };
}

/** Crude token estimate (~4 chars/token) for the mock provider only. */
export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function logCost(
  provider: ProviderName,
  model: string,
  cost: CostBreakdown,
): void {
  // Structured, grep-able log line. In production this would go to your
  // metrics/observability pipeline (see INTEGRATION-NOTES.md).
  console.log(
    JSON.stringify({
      evt: "llm_cost",
      provider,
      model,
      in_tok: cost.inputTokens,
      out_tok: cost.outputTokens,
      usd: Number(cost.totalCostUsd.toFixed(6)),
    }),
  );
}
