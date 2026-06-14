/**
 * llm.ts — LLM API client
 * 
 * A thin wrapper around the OpenAI SDK configured for OpenRouter.
 * 
 * Why use the OpenAI SDK for OpenRouter?
 * OpenRouter implements the OpenAI-compatible API, so the `openai` npm package
 * works out of the box — we just change the baseURL. This means:
 * - Full TypeScript types for messages, tool calls, etc.
 * - Battle-tested HTTP handling, retries, streaming
 * - We can swap to direct OpenAI or any compatible provider by changing one line
 */

import OpenAI from 'openai';
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
  ChatCompletion,
} from 'openai/resources/chat/completions.js';

// ============================================================================
// CLIENT SETUP
// ============================================================================

// Create the OpenAI client pointed at OpenRouter
// The API key comes from an environment variable (we'll set it when we run)
const client = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: process.env.OPENROUTER_API_KEY || '',
});

// The model to use — you can change this to any model on OpenRouter
// See https://openrouter.ai/models for the full list
const DEFAULT_MODEL = 'z-ai/glm-5v-turbo';

// ============================================================================
// CHAT FUNCTION
// ============================================================================
// This is the only function our agent loop needs. It sends messages + tools
// to the LLM and returns the response.

export async function chat(
  messages: ChatCompletionMessageParam[],
  tools: ChatCompletionTool[],
  model: string = DEFAULT_MODEL,
): Promise<ChatCompletion> {
  const response = await client.chat.completions.create({
    model,
    messages,
    tools,
    // temperature: 0 makes the model more deterministic (less creative/random)
    // Good for tool-using agents where you want reliable behavior
    temperature: 0,
  });

  return response;
}

// Re-export types that the agent will need
export type { ChatCompletionMessageParam, ChatCompletion };
