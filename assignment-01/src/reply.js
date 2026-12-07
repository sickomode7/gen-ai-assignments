import { config } from './config.js';
import { ai } from './geminiClient.js';
import { SYSTEM_INSTRUCTION, buildUserPrompt } from './prompt.js';

export async function generateReply({ customerName, complaint, tone }) {
  const result = await ai.models.generateContent({
    model: config.model,
    contents: [{
      role: 'user',
      parts: [{ text: buildUserPrompt({ customerName, complaint, tone }) }],
    }],
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: config.temperature,
    },
  });

  const text = typeof result.text === 'string' ? result.text.trim() : '';
  if (!text) throw new Error('Model returned an empty response.');
  return text;
}
