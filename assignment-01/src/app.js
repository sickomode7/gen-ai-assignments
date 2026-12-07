import express from 'express';
import { validateSupportRequest } from './validate.js';
import { generateReply as defaultGenerateReply } from './reply.js';

export function createApp({ generateReply = defaultGenerateReply } = {}) {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/support/reply', async (req, res) => {
    const validation = validateSupportRequest(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: 'Invalid request.', details: validation.errors });
    }

    try {
      const response = await generateReply(validation.value);
      return res.json({ response });
    } catch (error) {
      console.error('Support reply generation failed:', error.message);
      return res.status(502).json({ error: 'Support assistant is temporarily unavailable. Please try again.' });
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
