import 'dotenv/config';

function numberFromEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

export const config = {
  apiKey: process.env.GEMINI_API_KEY ?? '',
  model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  baseUrl: process.env.GEMINI_BASE_URL || '',
  port: numberFromEnv('PORT', 3000),
  temperature: numberFromEnv('TEMPERATURE', 0.4),
};

export function assertConfig() {
  if (!config.apiKey) {
    throw new Error('GEMINI_API_KEY is missing. Copy .env.example to .env and set it.');
  }
}
