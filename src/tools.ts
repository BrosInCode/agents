/**
 * tools.ts — Tool definitions and handlers
 * 
 * This file does two things:
 * 1. Defines the tools in JSON Schema format (so the LLM knows what's available)
 * 2. Implements the actual handler functions (so our harness can execute them)
 * 
 * The LLM never sees our handler code. It only sees the JSON Schema definitions.
 * When it decides to use a tool, it outputs a tool_call with a name and arguments.
 * Our harness then looks up the handler by name and runs it.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import type { ChatCompletionTool } from 'openai/resources/chat/completions.js';
import * as readline from 'node:readline/promises';

// ============================================================================
// TOOL DEFINITIONS
// ============================================================================
// These are sent to the LLM so it knows what tools exist.
// The LLM reads the `description` fields to understand when/how to use each tool.
// The `parameters` use JSON Schema to define expected arguments.

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

export const toolDefinitions: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'read_file',
      description:
        'Read the contents of a file. Returns the file content as a string. Use this to inspect code, configs, or any text file.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'The absolute or relative path to the file to read',
          },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description:
        'Write content to a file. Creates the file if it does not exist. Overwrites existing content. Use this to create or update files.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'The path to write the file to',
          },
          content: {
            type: 'string',
            description: 'The content to write to the file',
          },
        },
        required: ['path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_directory',
      description:
        'List the files and subdirectories in a directory. Returns names with a trailing / for directories.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'The directory path to list',
          },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_command',
      description:
        'Execute a shell command and return its output. Use this for running scripts, checking git status, listing processes, etc.',
      parameters: {
        type: 'object',
        properties: {
          command: {
            type: 'string',
            description: 'The shell command to execute',
          },
        },
        required: ['command'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ask_user',
      description:
        'Ask the user a question and return their response. Use this when you need clarification from the user.',
      parameters: {
        type: 'object',
        properties: {
          question: {
            type: 'string',
            description: 'The question to ask the user',
          },
        },
        required: ['question'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'web_fetch',
      description:
        'Fetch the content of a URL and return the response body as text. Use this to read web pages, fetch APIs, or retrieve any online resource. Handles HTTP/HTTPS URLs.',
      parameters: {
        type: 'object',
        properties: {
          url: {
            type: 'string',
            description: 'The URL to fetch (http:// or https://)',
          },
        },
        required: ['url'],
      },
    },
  },
];

// ============================================================================
// TOOL HANDLERS
// ============================================================================
// These are the actual functions that run when the LLM calls a tool.
// Each handler receives parsed arguments and returns a string result.
// The result string is sent back to the LLM as the tool's output.

// A simple registry: tool name → handler function
// Every handler takes an `args` object and returns a string (or throws
export const toolHandlers: Record<
  string,
  (args: Record<string, string>) => string | Promise<string>
> = {
  read_file: ({ path: filePath }) => {
    const resolved = path.resolve(filePath);

    if (!fs.existsSync(resolved)) {
      return `Error: File not found: ${resolved}`;
    }

    const content = fs.readFileSync(resolved, 'utf-8');
    return content;
  },

  write_file: ({ path: filePath, content }) => {
    const resolved = path.resolve(filePath);

    const dir = path.dirname(resolved);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(resolved, content, 'utf-8');
    return `Successfully wrote ${content.length} characters to ${resolved}`;
  },

  list_directory: ({ path: dirPath }) => {
    const resolved = path.resolve(dirPath);

    if (!fs.existsSync(resolved)) {
      return `Error: Directory not found: ${resolved}`;
    }

    const entries = fs.readdirSync(resolved, { withFileTypes: true });
    const lines = entries.map((entry) =>
      entry.isDirectory() ? `${entry.name}/` : entry.name,
    );

    return lines.join('\n') || '(empty directory)';
  },

  run_command: ({ command }) => {
    try {
      const output = execSync(command, {
        encoding: 'utf-8',
        timeout: 10_000,
        maxBuffer: 1024 * 1024,
      });
      return output || '(command produced no output)';
    } catch (error: any) {
      return `Command failed with exit code ${error.status}:\n${error.stderr || error.message}`;
    }
  },

  ask_user: async ({ question }) => {
    try {
      const answer = await rl.question(question + '\n> ');
      return answer;
    } catch (error: any) {
      return `Error: Failed to ask user: ${error.message}`;
    }
  },

  web_fetch: async (args) => {
    try {
      // Validate URL format
      new URL(args.url); // throws if invalid

      const response = await fetch(args.url, {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AI-Agent/1.0)',
          Accept: 'text/html,application/json,text/plain,*/*',
        },
        // Timeout after 15 seconds
        signal: AbortSignal.timeout(15_000),
      });

      // Get response text (handles both HTML and JSON)
      const text = await response.text();

      if (!response.ok) {
        return `Error: HTTP ${response.status} ${response.statusText}\n\nResponse body:\n${text.slice(0, 5000)}`;
      }

      // Truncate very large responses to avoid token bloat
      const MAX_LENGTH = 50_000;
      if (text.length > MAX_LENGTH) {
        return text.slice(0, MAX_LENGTH) +
          `\n\n... [truncated — total ${text.length} characters, showing first ${MAX_LENGTH}]`;
      }

      return text;
    } catch (error: any) {
      if (error instanceof TypeError && error.message.includes('Invalid URL')) {
        return `Error: Invalid URL "${args.url}". Make sure it starts with http:// or https://`;
      }
      if (error.name === 'TimeoutError' || error.message?.includes('abort')) {
        return `Error: Request timed out after 15 seconds for URL: ${args.url}`;
      }
      return `Error fetching "${args.url}": ${error.message}`;
    }
  },
};

// ============================================================================
// EXECUTE TOOL
// ============================================================================

export function executeTool(
  name: string,
  args: Record<string, string>,
): string | Promise<string> {
  const handler = toolHandlers[name];

  if (!handler) {
    return `Error: Unknown tool "${name}". Available tools: ${Object.keys(
      toolHandlers,
    ).join(', ')}`;
  }

  try {
    return handler(args);
  } catch (error: any) {
    return `Error executing ${name}: ${error.message}`;
  }
}
