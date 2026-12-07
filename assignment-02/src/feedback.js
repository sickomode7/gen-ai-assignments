import { chatModel } from './model.js';
import { SYSTEM_PROMPT, buildHumanPrompt } from './prompt.js';

export function extractText(message) {
  const content = message?.content;
  if (typeof content === 'string') return content.trim();

  if (Array.isArray(content)) {
    const text = content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part?.type === 'text') return part.text ?? '';
        return '';
      })
      .join('')
      .trim();
    return text;
  }

  return '';
}

export async function evaluateAnswer(input) {
  const message = await chatModel.invoke([
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: buildHumanPrompt(input) },
  ]);

  const text = extractText(message);
  if (!text) throw new Error('Model returned an empty evaluation.');
  return text;
}
