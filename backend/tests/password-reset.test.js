import crypto from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import { setEmailTransport } from '../src/services/emailService.js';

const CLIENT_ORIGIN = 'http://localhost:5173';

afterEach(() => {
  setEmailTransport(null);
});

const registerUser = async (app, email, password = 'oldpassword123') => {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .set('Origin', CLIENT_ORIGIN)
    .send({ name: 'Reset Tester', email, password });
  expect(res.status).toBe(201);
  return { agent, user: res.body.user };
};

const extractTokenFromEmail = (emailMessage) => {
  const match = emailMessage?.text?.match(/token=([a-f0-9]+)/i);
  return match ? match[1] : null;
};

describe('Forgot Password & Reset Password API', () => {
  it('stores only a SHA-256 hash of the token and returns identical responses for known and unknown emails', async () => {
    const sent = [];
    setEmailTransport(async (msg) => {
      sent.push(msg);
      return { delivered: true };
    });

    const app = createApp();
    await registerUser(app, 'known.reset@example.test');

    const knownRes = await request(app)
      .post('/api/auth/forgot-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ email: 'known.reset@example.test' });

    const unknownRes = await request(app)
      .post('/api/auth/forgot-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ email: 'unknown.reset@example.test' });

    expect(knownRes.status).toBe(200);
    expect(unknownRes.status).toBe(200);
    expect(knownRes.body).toEqual(unknownRes.body);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('known.reset@example.test');

    const rawToken = extractTokenFromEmail(sent[0]);
    expect(rawToken).toBeTruthy();
    expect(rawToken).toHaveLength(64);
    expect(JSON.stringify(knownRes.body)).not.toContain(rawToken);

    const dbUser = await User.findOne({ email: 'known.reset@example.test' }).select(
      '+passwordResetTokenHash +passwordResetExpiresAt +passwordResetUsedAt'
    );
    const expectedHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    expect(dbUser.passwordResetTokenHash).toBe(expectedHash);
    expect(dbUser.passwordResetTokenHash).not.toBe(rawToken);
    expect(dbUser.passwordResetExpiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(dbUser.passwordResetUsedAt).toBeNull();
  });

  it('resets password with valid token, rejects reuse, and invalidates existing JWT sessions', async () => {
    const sent = [];
    setEmailTransport(async (msg) => {
      sent.push(msg);
      return { delivered: true };
    });

    const app = createApp();
    const { agent: oldSession } = await registerUser(app, 'session.inval@example.test', 'oldpassword123');

    // Old session works before reset
    expect((await oldSession.get('/api/auth/me')).status).toBe(200);

    await request(app)
      .post('/api/auth/forgot-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ email: 'session.inval@example.test' });

    const rawToken = extractTokenFromEmail(sent[0]);
    expect(rawToken).toBeTruthy();

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ token: rawToken, password: 'brandnewpassword456' });
    expect(resetRes.status).toBe(200);

    // Existing session cookie must now be rejected because tokenVersion incremented
    const afterResetMe = await oldSession.get('/api/auth/me');
    expect(afterResetMe.status).toBe(401);

    // Token cannot be reused
    const reuseRes = await request(app)
      .post('/api/auth/reset-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ token: rawToken, password: 'anotherpassword789' });
    expect(reuseRes.status).toBe(400);

    // Reset fields cleared in DB
    const dbUser = await User.findOne({ email: 'session.inval@example.test' }).select(
      '+passwordResetTokenHash +passwordResetExpiresAt +passwordResetUsedAt'
    );
    expect(dbUser.passwordResetTokenHash).toBeNull();
    expect(dbUser.passwordResetExpiresAt).toBeNull();
    expect(dbUser.passwordResetUsedAt).toBeInstanceOf(Date);
    expect(dbUser.tokenVersion).toBe(1);

    // Old password fails, new password succeeds
    const oldLogin = await request(app)
      .post('/api/auth/login')
      .set('Origin', CLIENT_ORIGIN)
      .send({ email: 'session.inval@example.test', password: 'oldpassword123' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .set('Origin', CLIENT_ORIGIN)
      .send({ email: 'session.inval@example.test', password: 'brandnewpassword456' });
    expect(newLogin.status).toBe(200);
  });

  it('rejects expired, invalid, and weak-password reset attempts', async () => {
    const sent = [];
    setEmailTransport(async (msg) => {
      sent.push(msg);
      return { delivered: true };
    });

    const app = createApp();
    await registerUser(app, 'expired.reset@example.test');

    // Invalid email validation on forgot-password
    const badEmailRes = await request(app)
      .post('/api/auth/forgot-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ email: 'not-an-email' });
    expect(badEmailRes.status).toBe(400);

    // Invalid token
    const invalidTokenRes = await request(app)
      .post('/api/auth/reset-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ token: 'a'.repeat(64), password: 'validpassword123' });
    expect(invalidTokenRes.status).toBe(400);

    // Weak password
    const weakPwdRes = await request(app)
      .post('/api/auth/reset-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ token: 'a'.repeat(64), password: '123' });
    expect(weakPwdRes.status).toBe(400);

    // Expired token
    await request(app)
      .post('/api/auth/forgot-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ email: 'expired.reset@example.test' });
    const rawToken = extractTokenFromEmail(sent[0]);
    await User.updateOne(
      { email: 'expired.reset@example.test' },
      { $set: { passwordResetExpiresAt: new Date(Date.now() - 60_000) } }
    );

    const expiredRes = await request(app)
      .post('/api/auth/reset-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ token: rawToken, password: 'validpassword123' });
    expect(expiredRes.status).toBe(400);
  });

  it('enforces rate limits on forgot-password and reset-password endpoints', async () => {
    const app = createApp({
      rateLimits: {
        login: { windowMs: 60_000, max: 10, message: 'login limit' },
        register: { windowMs: 60_000, max: 10, message: 'register limit' },
        forgotPassword: { windowMs: 60_000, max: 2, message: 'Too many password reset requests.' },
        resetPassword: { windowMs: 60_000, max: 2, message: 'Too many password reset attempts.' },
        api: { windowMs: 60_000, max: 50, message: 'api limit' }
      }
    });

    for (let i = 0; i < 2; i += 1) {
      const res = await request(app)
        .post('/api/auth/forgot-password')
        .set('Origin', CLIENT_ORIGIN)
        .send({ email: 'rate@example.test' });
      expect(res.status).toBe(200);
    }
    const blockedForgot = await request(app)
      .post('/api/auth/forgot-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ email: 'rate@example.test' });
    expect(blockedForgot.status).toBe(429);

    for (let i = 0; i < 2; i += 1) {
      const res = await request(app)
        .post('/api/auth/reset-password')
        .set('Origin', CLIENT_ORIGIN)
        .send({ token: 'b'.repeat(64), password: 'validpassword123' });
      expect(res.status).toBe(400);
    }
    const blockedReset = await request(app)
      .post('/api/auth/reset-password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ token: 'b'.repeat(64), password: 'validpassword123' });
    expect(blockedReset.status).toBe(429);
  });
});
