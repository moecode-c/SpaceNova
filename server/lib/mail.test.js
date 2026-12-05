import { expect, test, vi } from 'vitest';
import { invitationMail, resetMail, verificationMail } from './mail-templates.js';

test('each message names the person and carries the link, as text and as HTML', () => {
  const url = 'https://spacenova.example/somewhere?token=abc';
  const mails = [
    verificationMail({ name: 'Layla', url, hours: 24 }),
    resetMail({ name: 'Layla', url, hours: 1 }),
    invitationMail({ inviterName: 'Layla', workspaceName: 'Dark skies', access: 'editor', url }),
  ];
  for (const { subject, text, html } of mails) {
    expect(subject).toBeTruthy();
    expect(text).toContain(url);
    expect(html).toContain(`href="${url}"`);
    for (const body of [text, html]) expect(body).toContain('Layla');
  }
});

test('a name cannot put markup into a message', () => {
  const { html } = verificationMail({
    name: '<img src=x onerror=alert(1)>',
    url: 'https://a.example',
    hours: 24,
  });
  expect(html).not.toContain('<img');
  expect(html).toContain('&lt;img');
});

test('without an SMTP server the message is printed', async () => {
  const { sendMail } = await vi.importActual('./mail.js');
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  await sendMail({
    to: 'layla@example.org',
    subject: 'Hello',
    text: 'Some text',
    html: '<p>Some text</p>',
  });
  expect(log.mock.calls.flat().join()).toMatch(/layla@example\.org: Hello\nSome text/);
  log.mockRestore();
});
