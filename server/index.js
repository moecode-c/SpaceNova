import { createApp } from './app.js';
import { config } from './lib/config.js';
import { connectDb } from './lib/db.js';

const app = await createApp();
await connectDb(config.mongoUrl);

// In development only this machine can reach the API, because DEV_AUTH trusts a header.
app.listen(config.port, config.production ? '0.0.0.0' : '127.0.0.1', (error) => {
  if (error) throw error;
  console.log(`SpaceNova API on http://localhost:${config.port}`);
});
