import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      // Pure functions: the engine and the front-end helpers. No database needed.
      { test: { name: 'unit', include: ['src/**/*.test.js'] } },
      {
        test: {
          name: 'server',
          include: ['server/**/*.test.js'],
          globalSetup: './server/test/global-setup.js',
          setupFiles: './server/test/setup.js',
          // Seeding a database for each file takes a while on a slow machine.
          hookTimeout: 60_000,
          env: {
            MONGO_URL: 'in memory, see server/test/setup.js',
            JWT_SECRET: 'only-for-tests-only-for-tests-only-for-tests',
            CLIENT_ORIGIN: 'http://localhost:5173',
            DEV_AUTH: 'true',
            SEED_PASSWORD: 'seeded-account-1',
          },
        },
      },
    ],
  },
});
