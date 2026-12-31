// The one place that calls Claude, with the API key saved in Settings.
import Anthropic from '@anthropic-ai/sdk';

const MODEL = 'claude-opus-5-6';

interface Question {
  system: string;
  content: string;
  /** The shape of the JSON to send back. */
  schema: Record<string, unknown>;
  /** Shown to the user if Claude can't answer. */
  failed: string;
}

/** Returns the parsed JSON answer. Throws an Error whose message can be shown to the user. */
export async function askClaude(apiKey: string, { system, content, schema, failed }: Question): Promise<unknown> {
  // The key is the user's own and stays in their browser, so calling from here is OK.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  let response;
  try {
    response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      // If a safety check wrongly declines a task, retry on another model automatically.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      system,
      messages: [{ role: 'user', content }],
    });
  } catch (error) {
    throw new Error(explain(error));
  }

  if (response.stop_reason !== 'end_turn') throw new Error(failed);
  try {
    return JSON.parse(response.content.map((b) => (b.type === 'text' ? b.text : '')).join(''));
  } catch {
    throw new Error(failed);
  }
}

function explain(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return 'That API key was rejected. Check it in Settings.';
  if (error instanceof Anthropic.RateLimitError) return 'Too many requests right now. Wait a minute and try again.';
  if (error instanceof Anthropic.APIConnectionError) return "Couldn't reach Claude. Check your internet connection.";
  if (error instanceof Anthropic.APIError) return `Claude returned an error: ${error.message}`;
  return 'Something went wrong. Try again.';
}
