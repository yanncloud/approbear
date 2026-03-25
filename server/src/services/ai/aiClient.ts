import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';

// ---------------------------------------------------------------------------
// Singleton Google Generative AI client
// ---------------------------------------------------------------------------

let clientInstance: GoogleGenerativeAI | null = null;
let clientApiKey: string | null = null;

function getApiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() ?? '';
}

function getClient(): GoogleGenerativeAI {
  const apiKey = getApiKey();

  if (!clientInstance) {
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not set. AI features are unavailable.');
    }

    clientInstance = new GoogleGenerativeAI(apiKey);
    clientApiKey = apiKey;
  }

  if (clientApiKey !== apiKey) {
    clientInstance = new GoogleGenerativeAI(apiKey);
    clientApiKey = apiKey;
  }

  return clientInstance;
}

function getModelName(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
}

/**
 * Returns true when the API key is configured and the client can be
 * instantiated. Use this before calling any generation helpers so callers
 * can fall back to mock data gracefully.
 */
export function isAIAvailable(): boolean {
  return getApiKey().length > 0;
}

// ---------------------------------------------------------------------------
// Internal: obtain a GenerativeModel with an optional system instruction
// ---------------------------------------------------------------------------

function getModel(systemInstruction?: string): GenerativeModel {
  const client = getClient();
  const modelConfig: { model: string; systemInstruction?: string } = {
    model: getModelName(),
  };
  if (systemInstruction) {
    modelConfig.systemInstruction = systemInstruction;
  }
  return client.getGenerativeModel(modelConfig);
}

// ---------------------------------------------------------------------------
// Public helpers
// ---------------------------------------------------------------------------

/**
 * Generate free-form text from Gemini.
 *
 * @param prompt            The user / task prompt.
 * @param systemInstruction Optional system-level instruction.
 * @returns                 The model's text response.
 */
export async function generateContent(
  prompt: string,
  systemInstruction?: string,
): Promise<string> {
  const model = getModel(systemInstruction);
  const result = await model.generateContent(prompt);
  const text = result.response.text();
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }
  return text;
}

/**
 * Generate a response from Gemini and parse it as JSON.
 *
 * The prompt should instruct the model to respond **only** with valid JSON.
 * This helper strips potential markdown code fences before parsing.
 *
 * @param prompt            The user / task prompt.
 * @param systemInstruction Optional system-level instruction.
 * @returns                 The parsed JSON object of type T.
 */
export async function generateJSON<T>(
  prompt: string,
  systemInstruction?: string,
): Promise<T> {
  const raw = await generateContent(prompt, systemInstruction);

  // Strip markdown code fences that Gemini sometimes wraps around JSON.
  const cleaned = raw
    .replace(/^```(?:json)?\s*\n?/i, '')
    .replace(/\n?```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch (parseError) {
    throw new Error(
      `Failed to parse Gemini response as JSON. Raw response:\n${raw}`,
    );
  }
}
