import { ChatGoogle } from '@langchain/google';
import { config } from './config.js';

// One reusable chat model for the process, not one per request.
export const chatModel = new ChatGoogle({
  model: config.model,
  apiKey: config.apiKey,
  temperature: config.temperature,
});
