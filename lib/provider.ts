import type { LLMProvider, ProviderName } from "./types";
import { createOpenAIProvider } from "./providers/openai";
import { createAnthropicProvider } from "./providers/anthropic";
import { createMockProvider } from "./providers/mock";

/**
 * Resolve which provider to use, honouring LLM_PROVIDER but auto-detecting
 * from available keys, and ALWAYS falling back to the mock provider so the app
 * is runnable with zero configuration (graceful no-key fallback).
 */
export function resolveProvider(): LLMProvider {
  const explicit = (process.env.LLM_PROVIDER || "").trim().toLowerCase();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();

  const openaiModel = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const anthropicModel =
    process.env.ANTHROPIC_MODEL?.trim() || "claude-3-5-haiku-latest";

  const want: ProviderName | "" =
    explicit === "openai" || explicit === "anthropic" || explicit === "mock"
      ? (explicit as ProviderName)
      : "";

  if (want === "mock") return createMockProvider();

  if (want === "openai") {
    if (!openaiKey) throw new Error("LLM_PROVIDER=openai but OPENAI_API_KEY is missing.");
    return createOpenAIProvider(openaiKey, openaiModel);
  }
  if (want === "anthropic") {
    if (!anthropicKey)
      throw new Error("LLM_PROVIDER=anthropic but ANTHROPIC_API_KEY is missing.");
    return createAnthropicProvider(anthropicKey, anthropicModel);
  }

  // Auto-detect.
  if (openaiKey) return createOpenAIProvider(openaiKey, openaiModel);
  if (anthropicKey) return createAnthropicProvider(anthropicKey, anthropicModel);

  // No key anywhere -> mock.
  return createMockProvider();
}
