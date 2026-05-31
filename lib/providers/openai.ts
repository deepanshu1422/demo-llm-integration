import type {
  LLMProvider,
  StructuredCallParams,
  StructuredCallResult,
} from "../types";

/**
 * OpenAI provider using the Chat Completions API with a single forced tool
 * call. Forcing the tool call is the most reliable way to get a structured
 * object that conforms to a JSON Schema across the gpt-4o / gpt-4.1 families.
 *
 * Uses raw fetch (no SDK) to keep the demo dependency-light and to make the
 * wire format explicit for reviewers.
 */
export function createOpenAIProvider(
  apiKey: string,
  model: string,
): LLMProvider {
  return {
    name: "openai",
    model,
    async callStructured(
      params: StructuredCallParams,
    ): Promise<StructuredCallResult> {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: params.temperature,
          messages: [
            { role: "system", content: params.system },
            { role: "user", content: params.user },
          ],
          tools: [
            {
              type: "function",
              function: {
                name: params.schemaName,
                description: "Return the extracted data in this exact shape.",
                parameters: params.jsonSchema,
              },
            },
          ],
          tool_choice: {
            type: "function",
            function: { name: params.schemaName },
          },
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`OpenAI ${res.status}: ${body.slice(0, 500)}`);
      }

      const json = await res.json();
      const call = json.choices?.[0]?.message?.tool_calls?.[0];
      const argStr = call?.function?.arguments;
      if (!argStr) {
        throw new Error("OpenAI returned no tool call arguments.");
      }

      let data: unknown;
      try {
        data = JSON.parse(argStr);
      } catch {
        throw new Error("OpenAI tool arguments were not valid JSON.");
      }

      return {
        data,
        model: json.model ?? model,
        usage: {
          inputTokens: json.usage?.prompt_tokens ?? 0,
          outputTokens: json.usage?.completion_tokens ?? 0,
        },
      };
    },
  };
}
