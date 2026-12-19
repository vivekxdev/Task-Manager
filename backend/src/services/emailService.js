import fs from 'node:fs/promises';
import path from 'node:path';

let customTransport = null;

export const setEmailTransport = (fn) => {
  customTransport = typeof fn === 'function' ? fn : null;
};

export const getEmailConfig = (env = process.env) => {
  const provider = (env.EMAIL_PROVIDER || '').trim().toLowerCase();
  const apiKey = (env.EMAIL_API_KEY || '').trim();
  const from = (env.EMAIL_FROM || '').trim();
  const supported = ['resend', 'sendgrid'].includes(provider);
  return {
    provider: supported ? provider : null,
    apiKey,
    from,
    configured: Boolean(supported && apiKey && from)
  };
};

export const getAppBaseUrl = (env = process.env) => {
  const explicit = (env.APP_URL || '').trim();
  if (explicit) {
    return explicit.replace(/\/+$/, '');
  }
  const clientUrls = (env.CLIENT_URLS || env.CLIENT_URL || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (clientUrls.length > 0) {
    return clientUrls[0].replace(/\/+$/, '');
  }
  return 'http://localhost:5173';
};

const sendViaResend = async ({ apiKey, from, to, subject, text, html }, fetchImpl) => {
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({ from, to: [to], subject, text, html }),
    signal: AbortSignal.timeout(15_000)
  });
  if (!res.ok) {
    const err = new Error(`Email provider rejected request (${res.status})`);
    err.statusCode = 502;
    throw err;
  }
  return { delivered: true, provider: 'resend' };
};

const sendViaSendGrid = async ({ apiKey, from, to, subject, text, html }, fetchImpl) => {
  const res = await fetchImpl('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }],
      from: { email: from },
      subject,
      content: [
        { type: 'text/plain', value: text },
        { type: 'text/html', value: html }
      ]
    }),
    signal: AbortSignal.timeout(15_000)
  });
  if (!res.ok) {
    const err = new Error(`Email provider rejected request (${res.status})`);
    err.statusCode = 502;
    throw err;
  }
  return { delivered: true, provider: 'sendgrid' };
};

const writeDevOutbox = async (filePath, message) => {
  const resolved = path.resolve(filePath);
  await fs.mkdir(path.dirname(resolved), { recursive: true });
  const record = {
    sentAt: new Date().toISOString(),
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html
  };
  await fs.writeFile(resolved, JSON.stringify(record, null, 2), 'utf8');
  return { delivered: false, devOutbox: true };
};

export const sendEmail = async (message, { env = process.env, fetchImpl = fetch } = {}) => {
  if (customTransport) {
    return customTransport(message);
  }

  const cfg = getEmailConfig(env);
  if (cfg.configured) {
    if (cfg.provider === 'resend') {
      return sendViaResend({ ...cfg, ...message }, fetchImpl);
    }
    return sendViaSendGrid({ ...cfg, ...message }, fetchImpl);
  }

  if (env.NODE_ENV === 'development' && env.DEV_EMAIL_OUTBOX_FILE) {
    return writeDevOutbox(env.DEV_EMAIL_OUTBOX_FILE, message);
  }

  return { delivered: false, reason: 'not_configured' };
};

export const sendPasswordResetEmail = async ({ to, name, resetUrl, expiresInMinutes }, options = {}) => {
  const safeName = name ? String(name).trim() : 'there';
  const subject = 'Reset your TaskFlow Pro password';
  const text = [
    `Hi ${safeName},`,
    '',
    'We received a request to reset your TaskFlow Pro password.',
    `Use the link below within ${expiresInMinutes} minutes to set a new password:`,
    resetUrl,
    '',
    'If you did not request this, you can safely ignore this email.'
  ].join('\n');

  const html = `
    <div style="font-family:Inter,system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#171717;">
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:600;">Reset your password</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#525252;">
        Hi ${escapeHtml(safeName)}, we received a request to reset your TaskFlow Pro password.
        This link expires in ${expiresInMinutes} minutes and can only be used once.
      </p>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:10px 18px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">
          Reset password
        </a>
      </p>
      <p style="margin:0;font-size:12px;line-height:1.5;color:#737373;">
        If you didn't request this, you can safely ignore this email. Your password won't change until you create a new one.
      </p>
    </div>
  `.trim();

  return sendEmail({ to, subject, text, html }, options);
};

const escapeHtml = (value) => (
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
);
