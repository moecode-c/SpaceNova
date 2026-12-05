import { MongoMemoryServer } from 'mongodb-memory-server-core';

/** One MongoDB for the whole run. Each test file gets its own database in it (see setup.js). */
export default async function startMongo({ provide }) {
  const server = await MongoMemoryServer.create();
  provide('mongoUrl', server.getUri());
  return () => server.stop();
}
