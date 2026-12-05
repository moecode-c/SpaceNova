/**
 * Everything the server reads from the environment, checked once at start.
 * The values live in `.env` (see `.env.example`); no secret has a default here.
 */

const { env } = process;
const production = env.NODE_ENV === 'production';

/** The value of a variable the server cannot run without. */
function required(name) {
  if (!env[name]) throw new Error(`${name} is not set. Copy .env.example to .env and fill it in.`);
  return env[name];
}

export const config = {
  production,
  port: Number(env.PORT || 4000),
  mongoUrl: required('MONGO_URL'),
  clientOrigin: required('CLIENT_ORIGIN'),
  // Without it, development prints mail in the console. Production has to send it.
  smtpUrl: production ? required('SMTP_URL') : env.SMTP_URL,
  mailFrom: env.MAIL_FROM || 'SpaceNova <no-reply@spacenova.example>',
};
