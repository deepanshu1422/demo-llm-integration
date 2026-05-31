export type ProviderName = "openai" | "anthropic" | "mock";

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

/** Result of a single structured-output call to a provider. */
export interface StructuredCallResult {
  /** Raw object the model returned (UNVALIDATED). */
  data: unknown;
  usage: TokenUsage;
  model: string;
}

export interface StructuredCallParams {
  /** System prompt establishing the extraction task. */
  system: string;
  /** The unstructured user text to extract from. */
  user: string;
  /** JSON Schema describing the required output shape. */
  jsonSchema: Record<string, unknown>;
  /** A short name for the schema (used as the tool/function name). */
  schemaName: string;
  temperature: number;
}

/** Provider-agnostic interface. Each backend implements this. */
export interface LLMProvider {
  name: ProviderName;
  model: string;
  /** Returns a structured object using native function-calling / JSON mode. */
  callStructured(params: StructuredCallParams): Promise<StructuredCallResult>;
}
