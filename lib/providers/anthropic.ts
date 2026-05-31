import type {
  LLMProvider,
  StructuredCallParams,
  StructuredCallResult,
} from "../types";

/**
 * Anthropic provider using the Messages API with a forced tool call. The tool
 * `input_schema` is the JSON Schema generated from our zod definition, and we
 * force `tool_choice` so the model always returns structured input.
 *
 * Prompt caching note: the `system` prompt is sent as a content block with
 * `cache_control: { type: "ephemeral" }`. When you extract many documents with
 * the SAME schema (the common batch case), the system prompt + schema are
 * identical every call, so Anthropic serves them from cache at ~10% of input
 * price after the first request. See INTEGRATION-NOTES.md for the economics.
 */
export function createAnthropicProvider(
  apiKey: string,
  model: string,
): LLMProvider {
  return {
    name: "anthropic",
    model,
    async callStructured(
      params: StructuredCallParams,
    ): Promise<StructuredCallResult> {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: 1500,
          temperature: params.temperature,
          system: [
            {
              type: "text",
              text: params.system,
              // Cache the (stable) system prompt across same-schema calls.
              cache_control: { type: "ephemeral" },
            },
          ],
          tools: [
            {
              name: params.schemaName,
              description: "Return the extracted data in this exact shape.",
              input_schema: params.jsonSchema,
            },
          ],
          tool_choice: { type: "tool", name: params.schemaName },
          messages: [{ role: "user", content: params.user }],
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Anthropic ${res.status}: ${body.slice(0, 500)}`);
      }

      const json = await res.json();
      const toolBlock = (json.content ?? []).find(
        (b: { type: string }) => b.type === "tool_use",
      );
      if (!toolBlock) {
        throw new Error("Anthropic returned no tool_use block.");
      }

      const usage = json.usage ?? {};
      // Count cached-read tokens toward input for cost transparency.
      const inputTokens =
        (usage.input_tokens ?? 0) +
        (usage.cache_read_input_tokens ?? 0) +
        (usage.cache_creation_input_tokens ?? 0);

      return {
        data: toolBlock.input,
        model: json.model ?? model,
        usage: {
          inputTokens,
          outputTokens: usage.output_tokens ?? 0,
        },
      };
    },
  };
}
