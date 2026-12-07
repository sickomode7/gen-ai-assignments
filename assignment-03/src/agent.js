import { createAgent } from 'langchain';
import { getChatModel, getSearchTool } from './model.js';
import { SYSTEM_PROMPT, buildUserMessage } from './prompt.js';

let agent;

// Built once per process. createAgent wires the model + Tavily tool into a
// ReAct loop: model decides to search, tool runs, results return to the model.
function getAgent() {
  agent ??= createAgent({
    model: getChatModel(),
    tools: [getSearchTool()],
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

export async function analyzeProfile(profile) {
  const result = await getAgent().invoke(
    { messages: [{ role: 'user', content: buildUserMessage(profile) }] },
    { recursionLimit: 30 },
  );

  const text = extractFinalText(result);
  if (!text) throw new Error('Agent returned no final answer.');
  return text;
}
