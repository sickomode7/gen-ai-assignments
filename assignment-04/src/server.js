import 'dotenv/config';
import { createApp } from './app.js';
import { assertConfig, config } from './config.js';

assertConfig();

const app = createApp();

app.listen(config.port, () => {
  console.log(`University helpdesk listening on http://localhost:${config.port}`);
  console.log(`Model: ${config.model}`);
});
