/**
 * main.ts — Entry point
 * 
 * This is where we wire everything together and run the agent.
 * Multi-turn: the user can keep chatting with the agent in a loop.
 * Type "exit" or "quit" to leave.
 * 
 * Usage:
 *   OPENROUTER_API_KEY=sk-... npx tsx src/main.ts
 */

import * as readline from 'readline/promises';
import { runAgent, createConversation } from './agent.js';

// ============================================================================
// MAIN
// ============================================================================

async function main() {
  // ── Check for API key ──
  if (!process.env.OPENROUTER_API_KEY) {
    console.error('Error: OPENROUTER_API_KEY environment variable is not set.');
    console.error('');
    console.error('Get your API key from: https://openrouter.ai/keys');
    console.error('Then run:');
    console.error('  export OPENROUTER_API_KEY=sk-or-v1-...');
    process.exit(1);
  }

  // ── Create readline interface (stays open for multi-turn) ──
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });

  console.log('🤖 Agent ready! Type your task below. Type "exit" to quit.\n');

  // ── Create conversation (persists across turns) ──
  const conversation = createConversation();

  // ── Multi-turn loop ──
  while (true) {
    const task = await rl.question('> ');

    // Exit commands
    if (!task.trim() || ['exit', 'quit'].includes(task.trim().toLowerCase())) {
      console.log('👋 Goodbye!');
      break;
    }

    // Run the agent for this turn (same conversation array every time)
    try {
      const result = await runAgent(task, conversation);

      console.log('\n' + '═'.repeat(60));
      console.log('📋 FINAL ANSWER:');
      console.log('═'.repeat(60));
      console.log(result);
      console.log(''); // blank line before next prompt
    } catch (error: any) {
      console.error('\n❌ Agent error:', error.message);
    }
  }

  // Only close when the user is done
  rl.close();
}

// Run it
main();
