import { ChatGoogle } from '@langchain/google';
import { config } from './config.js';

let model;

export function getChatModel() {
  model ??= new ChatGoogle({
    apiKey: config.apiKey,
    model: config.model,
    temperature: config.temperature,
  });
  return model;
}
