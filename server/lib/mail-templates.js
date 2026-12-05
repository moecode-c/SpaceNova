/** The messages SpaceNova sends. Each function returns { subject, text, html } for sendMail. */

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (character) => ENTITIES[character]);

/** A heading, a few lines and one link, as plain text and as HTML. Names come from people, so they are escaped. */
function message(subject, lines, link) {
  return {
    subject,
    text: [...lines, `${link.label}: ${link.url}`].join('\n\n'),
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">
<p style="font-weight:bold;letter-spacing:1px">SPACENOVA</p>
${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('\n')}
<p><a href="${escapeHtml(link.url)}" style="display:inline-block;padding:12px 20px;background:#000;color:#fff;text-decoration:none">${escapeHtml(link.label)}</a></p>
<p style="color:#666;font-size:13px">If the button does not work, open this address: ${escapeHtml(link.url)}</p>
</div>`,
  };
}

/** Sent after registration, and to a new address before an email change takes effect. */
export function verificationMail({ name, url, hours }) {
  return message(
    'Confirm your email address',
    [
      `Hello ${name},`,
      `Confirm this address to use it with SpaceNova. The link works once and expires in ${hours} hours.`,
      'If you did not ask for this, you can ignore this message.',
    ],
    { label: 'Confirm address', url },
  );
}

/** Sent when somebody asks to reset the password of an existing account. */
export function resetMail({ name, url, hours }) {
  return message(
    'Reset your password',
    [
      `Hello ${name},`,
      `Choose a new password with the link below. It works once and expires in ${hours} hour.`,
      'If you did not ask for this, ignore this message and your password stays the same.',
    ],
    { label: 'Choose a new password', url },
  );
}

/** Sent by the workspaces module when a Researcher invites a collaborator. */
export function invitationMail({ inviterName, workspaceName, access, url }) {
  return message(
    `${inviterName} invited you to a SpaceNova workspace`,
    [
      `${inviterName} invited you to the research workspace "${workspaceName}" with ${access} access.`,
      'Sign in with this address to open it, or create an account with it first.',
    ],
    { label: 'Open SpaceNova', url },
  );
}
