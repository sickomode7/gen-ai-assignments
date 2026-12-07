import { ChatGoogle } from '@langchain/google';
import { TavilySearch } from '@langchain/tavily';
import { config } from './config.js';

let model;
let search;

export function getChatModel() {
  model ??= new ChatGoogle({
    apiKey: config.apiKey,
    model: config.model,
    temperature: config.temperature,
  });
  return model;
}

export function getSearchTool() {
  search ??= new TavilySearch({
    tavilyApiKey: config.tavilyApiKey,
    maxResults: config.tavilyMaxResults,
    searchDepth: 'advanced',
  });
  return search;
}
