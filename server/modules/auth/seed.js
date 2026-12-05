import { hashPassword } from './service.js';

export default {
  /** Every seeded account gets the password in SEED_PASSWORD. */
  users: async ({ users }) => {
    const passwordHash = await hashPassword(process.env.SEED_PASSWORD);
    return users.map((user) => ({
      _id: user.id,
      email: user.email,
      name: user.name,
      institution: user.institution,
      timezone: user.timezone,
      passwordHash,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
      // The server has no second factor, so no account may claim to use one.
      twoFactor: false,
      createdAt: user.createdAt,
      lastSeenAt: user.lastSeenAt,
    }));
  },
};
