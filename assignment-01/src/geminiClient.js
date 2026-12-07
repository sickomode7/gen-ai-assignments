import { GoogleGenAI } from '@google/genai';
import { config } from './config.js';

const options = { apiKey: config.apiKey };
if (config.baseUrl) {
  options.httpOptions = { baseUrl: config.baseUrl };
}

// Single reusable client: constructing it per request would rebuild the HTTP layer.
export const ai = new GoogleGenAI(options);
