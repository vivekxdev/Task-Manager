import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import Task from '../src/models/Task.js';
import Notification from '../src/models/Notification.js';
import { processDueReminders } from '../src/services/reminderService.js';
import { setEmailTransport } from '../src/services/emailService.js';
import { validateEnv } from '../src/config/env.js';

const CLIENT_ORIGIN = 'http://localhost:5173';

afterEach(() => {
  setEmailTransport(null);
  delete process.env.CLOUDINARY_CLOUD_NAME;
});

const registerUser = async (app, email) => {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .set('Origin', CLIENT_ORIGIN)
    .send({ name: 'Prod User', email, password: 'password123' });
  expect(res.status).toBe(201);
  return { agent, user: res.body.user };
};

describe('Production Readiness: completedAt, reminders, attachments, and env validation', () => {
  it('tracks completedAt accurately and prevents old task edits from skewing completionTrend', async () => {
    const app = createApp();
    const { agent } = await registerUser(app, 'completedat@example.test');

    const createRes = await agent
      .post('/api/tasks')
      .set('Origin', CLIENT_ORIGIN)
      .send({ title: 'Finish report', description: 'Quarterly summary', status: 'completed' });
    expect(createRes.status).toBe(201);
    const taskId = createRes.body.data._id;
    expect(createRes.body.data.completedAt).toBeTruthy();

    // Backdate completedAt to 20 days ago
    const oldDate = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
    await Task.updateOne({ _id: taskId }, { $set: { completedAt: oldDate } });

    // Edit title only — completedAt stays old so 7-day trend stays 0
    const editRes = await agent
      .put(`/api/tasks/${taskId}`)
      .set('Origin', CLIENT_ORIGIN)
      .send({ title: 'Finish Q4 report' });
    expect(editRes.status).toBe(200);
    expect(new Date(editRes.body.data.completedAt).getTime()).toBe(oldDate.getTime());

    const analyticsRes = await agent.get('/api/analytics/overview?days=7');
    expect(analyticsRes.status).toBe(200);
    const totalCompletedInTrend = analyticsRes.body.data.completionTrend.reduce((s, d) => s + d.completed, 0);
    expect(totalCompletedInTrend).toBe(0);

    // Reopening clears completedAt
    const reopenRes = await agent
      .put(`/api/tasks/${taskId}`)
      .set('Origin', CLIENT_ORIGIN)
      .send({ status: 'in_progress' });
    expect(reopenRes.body.data.completedAt).toBeNull();
  });

  it('dispatches due task reminders exactly once and resets reminderSentAt on reschedule', async () => {
    const sentEmails = [];
    setEmailTransport(async (msg) => {
      sentEmails.push(msg);
      return { delivered: true };
    });

    const app = createApp();
    const { agent, user } = await registerUser(app, 'reminders@example.test');
    const pastReminder = new Date(Date.now() - 5 * 60 * 1000).toISOString();

    const taskRes = await agent
      .post('/api/tasks')
      .set('Origin', CLIENT_ORIGIN)
      .send({ title: 'Call client', description: 'Follow up', reminderAt: pastReminder });
    const taskId = taskRes.body.data._id;

    const firstRun = await processDueReminders({ now: new Date() });
    expect(firstRun).toBe(1);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe('reminders@example.test');
    expect(await Notification.countDocuments({ user: user.id, title: 'Task reminder' })).toBe(1);

    // Second run must NOT duplicate notification
    const secondRun = await processDueReminders({ now: new Date() });
    expect(secondRun).toBe(0);
    expect(await Notification.countDocuments({ user: user.id, title: 'Task reminder' })).toBe(1);

    // Rescheduling clears reminderSentAt
    const nextReminder = new Date(Date.now() - 60_000).toISOString();
    await agent
      .put(`/api/tasks/${taskId}`)
      .set('Origin', CLIENT_ORIGIN)
      .send({ reminderAt: nextReminder });
    const updatedTask = await Task.findById(taskId);
    expect(updatedTask.reminderSentAt).toBeNull();
  });

  it('enforces attachment publicId scoping when CLOUDINARY_CLOUD_NAME is configured', async () => {
    process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
    const app = createApp();
    const { agent } = await registerUser(app, 'attachscope@example.test');

    const taskRes = await agent
      .post('/api/tasks')
      .set('Origin', CLIENT_ORIGIN)
      .send({ title: 'Upload spec', description: 'Attachment security test' });
    const taskId = taskRes.body.data._id;

    const badPublicIdRes = await agent
      .post(`/api/tasks/${taskId}/attachments`)
      .set('Origin', CLIENT_ORIGIN)
      .send({
        publicId: 'other-folder/evil',
        url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/other-folder/evil.png',
        originalName: 'evil.png'
      });
    expect(badPublicIdRes.status).toBe(400);

    const goodRes = await agent
      .post(`/api/tasks/${taskId}/attachments`)
      .set('Origin', CLIENT_ORIGIN)
      .send({
        publicId: `taskflow-pro/tasks/${taskId}/spec`,
        url: `https://res.cloudinary.com/demo-cloud/image/upload/v1/taskflow-pro/tasks/${taskId}/spec.png`,
        originalName: 'spec.png'
      });
    expect(goodRes.status).toBe(201);
  });

  it('validates EMAIL_PROVIDER and PASSWORD_RESET_TOKEN_MINUTES in env.js', () => {
    expect(() => validateEnv({
      NODE_ENV: 'development',
      JWT_SECRET: 'test-secret-with-safe-length-123456',
      EMAIL_PROVIDER: 'invalid-provider'
    })).toThrow(/EMAIL_PROVIDER/);

    expect(() => validateEnv({
      NODE_ENV: 'development',
      JWT_SECRET: 'test-secret-with-safe-length-123456',
      PASSWORD_RESET_TOKEN_MINUTES: '2'
    })).toThrow(/PASSWORD_RESET_TOKEN_MINUTES/);
  });
});
