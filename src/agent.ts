import { chat } from './llm.js';
import { toolDefinitions, executeTool } from './tools.js';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions.js';

interface AgentConfig {
  systemPrompt: string;
  maxIterations: number;
  model?: string;
}

const DEFAULT_CONFIG: AgentConfig = {
  systemPrompt: `You are a helpful coding assistant with access to tools for reading files, writing files, listing directories, and running shell commands.

Environment:
- Operating system: ${process.platform}
- Current working directory: ${process.cwd()}
- Home directory: ${process.env.HOME}
- Current time: ${new Date().toISOString()}

Use the available tools to help the user with their task. Think step by step:
1. First understand what the user is asking
2. Use tools to gather information if needed
3. Use tools to take action if needed
4. Provide a clear summary of what you did

When you have completed the task, respond with your final answer. Do not make up file contents or command outputs — always use tools to verify.`,

  maxIterations: 20,
};

export function createConversation(config: Partial<AgentConfig> = {}): ChatCompletionMessageParam[] {
  const { systemPrompt } = { ...DEFAULT_CONFIG, ...config };
  return [
    { role: 'system' as const, content: systemPrompt },
  ];
}

export async function runAgent(
  userMessage: string,
  messages: ChatCompletionMessageParam[],
  config: Partial<AgentConfig> = {},
): Promise<string> {
  const { maxIterations, model } = { ...DEFAULT_CONFIG, ...config };

  messages.push({ role: 'user', content: userMessage });

  console.log('\n🤖 Agent started');
  console.log(`📝 Task: "${userMessage}"`);
  console.log(`⚙️  Model: ${model || 'default'}`);
  console.log('─'.repeat(60));

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    console.log(`\n🔄 Iteration ${iteration}/${maxIterations}`);

    const response = await chat(messages, toolDefinitions, model);
    const choice = response.choices[0];

    if (!choice) {
      throw new Error('No response from LLM');
    }

    const assistantMessage = choice.message;

    if (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
      console.log(`🔧 LLM requested ${assistantMessage.tool_calls.length} tool call(s)`);

      messages.push(assistantMessage);

      for (const toolCall of assistantMessage.tool_calls) {
        const toolName = toolCall.function.name;
        const toolArgs = JSON.parse(toolCall.function.arguments);

        console.log(`  📌 Calling: ${toolName}(${JSON.stringify(toolArgs)})`);

        const result = await executeTool(toolName, toolArgs);

        const preview = result.length > 200 ? result.slice(0, 200) + '...' : result;
        console.log(`  ✅ Result: ${preview}`);

        messages.push({
          role: 'tool' as const,
          tool_call_id: toolCall.id,
          content: result,
        });
      }

      continue;
    }

    const finalAnswer = assistantMessage.content || '(no response)';
    console.log('\n' + '─'.repeat(60));
    console.log('✅ Agent finished');
    return finalAnswer;
  }

  console.log('\n⚠️  Max iterations reached');
  return 'I was unable to complete the task within the iteration limit.';
}
