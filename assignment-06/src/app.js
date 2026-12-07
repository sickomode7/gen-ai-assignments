import express from 'express';
import { validateChatRequest } from './validate.js';
import { answerShoppingQuestion as defaultAnswer } from './agent.js';

export function createApp({ answer = defaultAnswer } = {}) {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/shopping/chat', async (req, res) => {
    const validation = validateChatRequest(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: 'Invalid request.', details: validation.errors });
    }

    try {
      const response = await answer(validation.value.prompt);
      return res.json({ response });
    } catch (error) {
      console.error('Shopping answer failed:', error.message);
      return res.status(502).json({ error: 'Shopping advisor is temporarily unavailable. Please try again.' });
    }
  });

  app.use((error, req, res, next) => {
    if (error?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid request.', details: ['Body must be valid JSON.'] });
    }
    return next(error);
  });

  return app;
}
