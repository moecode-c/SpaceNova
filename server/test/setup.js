import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, beforeAll, inject, vi } from 'vitest';
import { connectDb } from '../lib/db.js';
import { seedDatabase } from '../lib/seed.js';

/* Every test file starts with its own freshly seeded database, and no test sends mail. */

vi.mock('../lib/mail.js', () => ({ sendMail: vi.fn() }));

beforeAll(async () => {
  await connectDb(inject('mongoUrl') + randomUUID());
  await seedDatabase();
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
