import nodemailer from 'nodemailer';
import { config } from './config.js';

const transport = nodemailer.createTransport(config.smtpUrl || { jsonTransport: true });

/** Send one message through SMTP, or print it when no SMTP_URL is set (development only). */
export async function sendMail({ to, subject, text, html }) {
  await transport.sendMail({ from: config.mailFrom, to, subject, text, html });
  if (!config.smtpUrl) console.log(`[mail] to ${to}: ${subject}\n${text}\n`);
}
