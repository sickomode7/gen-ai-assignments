import express from 'express';
import { validateEvaluationRequest } from './validate.js';
import { evaluateAnswer as defaultEvaluate } from './feedback.js';

export function createApp({ evaluate = defaultEvaluate } = {}) {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/interview/evaluate', async (req, res) => {
    const validation = validateEvaluationRequest(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: 'Invalid request.', details: validation.errors });
    }

    try {
      const response = await evaluate(validation.value);
      return res.json({ response });
    } catch (error) {
      console.error('Interview evaluation failed:', error.message);
      return res.status(502).json({ error: 'Evaluator is temporarily unavailable. Please try again.' });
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
