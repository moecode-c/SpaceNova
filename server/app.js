import { existsSync, readdirSync } from 'node:fs';
import cookieParser from 'cookie-parser';
import express from 'express';
import { authContext } from './lib/auth-context.js';
import { errorHandler, notFound } from './lib/errors.js';

const MODULES = new URL('./modules/', import.meta.url);

/** Build the API. Every folder in server/modules with a routes.js is mounted at /api. */
export async function createApp() {
  const app = express();

  app.use(cookieParser());
  app.use(authContext);
  app.use(express.json());

  for (const name of readdirSync(MODULES)) {
    if (existsSync(new URL(`${name}/routes.js`, MODULES))) {
      app.use('/api', (await import(`./modules/${name}/routes.js`)).default);
    }
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
