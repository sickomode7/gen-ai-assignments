import express from 'express';
import { validateCareerRequest } from './validate.js';
import { analyzeProfile as defaultAnalyze } from './agent.js';

export function createApp({ analyze = defaultAnalyze } = {}) {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/career/analyze', async (req, res) => {
    const validation = validateCareerRequest(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: 'Invalid request.', details: validation.errors });
    }

    try {
      const response = await analyze(validation.value);
      return res.json({ response });
    } catch (error) {
      console.error('Career analysis failed:', error.message);
      return res.status(502).json({
        error: 'Research failed: search or model service is unavailable. No market evidence could be retrieved.',
      });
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
