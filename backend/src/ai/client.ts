import Anthropic from '@anthropic-ai/sdk';

/**
 * Shared Anthropic client. Reads ANTHROPIC_API_KEY from the environment.
 *
 * We keep this as a lazy singleton so modules can import the client without
 * blowing up at import time if the env var isn't set (e.g. during tests).
 */
let _client: Anthropic | null = null;

export function getClient(): Anthropic {
  if (_client) return _client;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      'ANTHROPIC_API_KEY is not set. Add it to backend/.env before calling AI features.'
    );
  }
  _client = new Anthropic({ apiKey });
  return _client;
}

/**
 * Default model for classification and short analytical tasks. Opus 4.6 per
 * the Claude API skill default. Downgrade to Sonnet/Haiku only if the user
 * explicitly asks for a different model.
 */
export const DEFAULT_MODEL = 'claude-opus-4-6';

/**
 * Parse a JSON object out of a model response that is expected to be
 * structured JSON (via output_config.format or strict prompting). Throws
 * with context if parsing fails — the caller decides whether to retry or
 * fall back to a heuristic.
 */
export function parseJsonFromResponse<T>(response: Anthropic.Message): T {
  const textBlock = response.content.find(
    (b): b is Anthropic.TextBlock => b.type === 'text'
  );
  if (!textBlock) {
    throw new Error('AI response contained no text block');
  }
  try {
    return JSON.parse(textBlock.text) as T;
  } catch (err) {
    throw new Error(
      `Failed to parse AI response as JSON: ${(err as Error).message}. Raw text: ${textBlock.text.slice(0, 200)}`
    );
  }
}

/**
 * Reset the cached client. For tests that want to swap API keys between
 * cases.
 */
export function resetClientForTests(): void {
  _client = null;
}
