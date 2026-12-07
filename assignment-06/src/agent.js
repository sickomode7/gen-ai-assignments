import { createAgent } from 'langchain';
import { getChatModel, getSearchTool } from './model.js';
import { SYSTEM_PROMPT, buildUserMessage } from './prompt.js';
import { catalogTools } from './tools.js';

let agent;

function getAgent() {
  agent ??= createAgent({
    model: getChatModel(),
    tools: [...catalogTools, getSearchTool()],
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

export function collectSourceUrls(result) {
  const messages = Array.isArray(result?.messages) ? result.messages : [];
  const urls = new Set();

  for (const message of messages) {
    const type = message?.getType?.() ?? message?.type ?? message?.role;
    if (type !== 'tool') continue;

    for (const match of messageText(message).matchAll(/https?:\/\/[^\s"'<>\\)]+/g)) {
      urls.add(match[0].replace(/[.,;]+$/, ''));
    }
  }

  return [...urls].slice(0, 5);
}

function withSources(text, result) {
  if (/https?:\/\//.test(text)) return text;

  const urls = collectSourceUrls(result);
  return urls.length > 0 ? `${text}\n\nSources: ${urls.join(' ')}` : text;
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

export async function answerShoppingQuestion(prompt) {
  const result = await getAgent().invoke(
    { messages: [{ role: 'user', content: buildUserMessage(prompt) }] },
    { recursionLimit: 30 },
  );

  const text = extractFinalText(result);
  if (!text) throw new Error('Agent returned no final answer.');
  return withSources(text, result);
}
