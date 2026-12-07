import { createAgent } from 'langchain';
import { getChatModel } from './model.js';
import { SYSTEM_PROMPT, buildUserMessage } from './prompt.js';
import { expenseTools } from './tools.js';

let agent;

function getAgent() {
  agent ??= createAgent({
    model: getChatModel(),
    tools: expenseTools,
    systemPrompt: SYSTEM_PROMPT,
  });
  return agent;
}

export function extractFinalText(result) {
  const messages = Array.isArray(result?.messages) ? result.messages : [];

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    const type = message?.getType?.() ?? message?.type ?? message?.role;
    if (type !== 'ai' && type !== 'assistant') continue;

    const text = messageText(message);
    if (text) return text;
  }
  return '';
}

function messageText(message) {
  const content = message?.content;
  if (typeof content === 'string') return content.trim();

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part?.type === 'text') return part.text ?? '';
        return '';
      })
      .join('')
      .trim();
  }
  return '';
}

export async function answerExpenseQuestion(prompt, { authorizeExpenseChanges = false } = {}) {
  const result = await getAgent().invoke(
    { messages: [{ role: 'user', content: buildUserMessage(prompt) }] },
    {
      recursionLimit: 25,
      configurable: { authorizeExpenseChanges },
    },
  );

  const text = extractFinalText(result);
  if (!text) throw new Error('Agent returned no final answer.');
  return text;
}
