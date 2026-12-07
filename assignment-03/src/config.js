import 'dotenv/config';

function numberFromEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

export const config = {
  apiKey: process.env.GEMINI_API_KEY ?? '',
  tavilyApiKey: process.env.TAVILY_API_KEY ?? '',
  model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  port: numberFromEnv('PORT', 3002),
  temperature: numberFromEnv('TEMPERATURE', 0.2),
  tavilyMaxResults: numberFromEnv('TAVILY_MAX_RESULTS', 5),
  tavilySearchDepth: process.env.TAVILY_SEARCH_DEPTH === 'basic' ? 'basic' : 'advanced',
};

export function assertConfig() {
  const missing = [];
  if (!config.apiKey) missing.push('GEMINI_API_KEY');
  if (!config.tavilyApiKey) missing.push('TAVILY_API_KEY');
  if (missing.length > 0) {
    throw new Error(`${missing.join(' and ')} missing. Copy .env.example to .env and set it.`);
  }
}
