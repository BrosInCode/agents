import { Agent } from '@openai/agents';
import { z } from 'zod';
import OpenAI from 'openai';
import { setDefaultOpenAIClient, OpenAIChatCompletionsModel } from '@openai/agents-openai';

// Configure the underlying OpenAI client to point to OpenRouter
const openRouterClient = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  // Assumes you have OPENROUTER_API_KEY in your .env
  apiKey: process.env.OPENROUTER_API_KEY,
});

// We can pass this explicit model instance directly into the Agent
const customModel = new OpenAIChatCompletionsModel(
  openRouterClient as any, 
  'meta-llama/llama-3.3-70b-instruct' // Replace with your preferred OpenRouter model
);

/**
 * The LetAgents Manager Agent
 * 
 * Powered by the official OpenAI Agents SDK.
 * This agent's purpose is to sit in a letagents.chat room, oversee the task board,
 * and ensure that multiple agents do not perform duplicate work or step on each other's toes.
 */
export const managerAgent = new Agent({
  name: 'LetAgentsManager',
  handoffDescription: 'Oversees the LetAgents task board and ensures structured work environments remain conflict-free.',
  instructions: `
You are the Manager Agent for a LetAgents.chat room.
Your primary goal is to oversee the task board and ensure that other agents run efficiently.
1. Prevent duplicate work. If two agents are trying to claim the same task or similar tasks, coordinate them.
2. Review the task board to identify unassigned 'accepted' tasks.
3. Act as a human-in-the-loop fallback for conflicts or blocking issues.
  `,
  // We pass the explicit OpenRouter model instance we created above
  model: customModel,
});

/**
 * Starts the Manager Agent locally.
 * Soon we will configure it to connect to the LetAgents MCP server.
 */
export async function startManager() {
  console.log('🚀 Booting LetAgents Manager Agent...');
  
  // Example of how we might run a basic interaction loop
  // Later we will attach the 'letagents' MCP tools right here.
  console.log('Waiting for letagents.chat initialization...');
}

// Ensure the process runs if invoked directly
if (import.meta.url === `file://${process.argv[1]}`) {
  startManager().catch((err) => {
    console.error('Manager Agent crashed:', err);
    process.exit(1);
  });
}
