import { ChatGoogle } from '@langchain/google';
import { TavilySearch } from '@langchain/tavily';
import { config } from './config.js';

let model;
let search;

// Lazy singletons: one model and one search tool per process, but not built at
// import time so validation/tests can run without credentials.
export function getChatModel() {
  model ??= new ChatGoogle({
    model: config.model,
    apiKey: config.apiKey,
    temperature: config.temperature,
  });
  return model;
}

export function getSearchTool() {
  search ??= new TavilySearch({
    tavilyApiKey: config.tavilyApiKey,
    maxResults: config.tavilyMaxResults,
    searchDepth: config.tavilySearchDepth,
  });
  return search;
}
