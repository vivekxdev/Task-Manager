import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import request from 'supertest';
import Task from '../src/models/Task.js';
import TaskComment from '../src/models/TaskComment.js';
import TaskActivity from '../src/models/TaskActivity.js';
import { generateAiText } from '../src/services/aiService.js';

const CLIENT_ORIGIN = 'http://localhost:5173';

const registerAgent = async (app, email, name = 'Audit User') => {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .set('Origin', CLIENT_ORIGIN)
    .send({ name, email, password: 'password123' });
  expect(res.status).toBe(201);
  return { agent, user: res.body.user };
};

describe('UI/UX Audit & Security Hardening Regressions', () => {
  it('supports profile name updates and password changes via /api/auth/me and /api/auth/password', async () => {
    const app = createApp();
    const { agent } = await registerAgent(app, 'profile.audit@example.test', 'Original Name');

    const updateRes = await agent
      .put('/api/auth/me')
      .set('Origin', CLIENT_ORIGIN)
      .send({ name: 'Updated Name' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Updated Name');

    const badPwdRes = await agent
      .put('/api/auth/password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ currentPassword: 'wrong-password', newPassword: 'newpassword123' });
    expect(badPwdRes.status).toBe(401);

    const goodPwdRes = await agent
      .put('/api/auth/password')
      .set('Origin', CLIENT_ORIGIN)
      .send({ currentPassword: 'password123', newPassword: 'newpassword123' });
    expect(goodPwdRes.status).toBe(200);

    const freshAgent = request.agent(app);
    const loginRes = await freshAgent
      .post('/api/auth/login')
      .set('Origin', CLIENT_ORIGIN)
      .send({ email: 'profile.audit@example.test', password: 'newpassword123' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.name).toBe('Updated Name');
  });

  it('prevents non-owner admins from demoting or removing the workspace owner', async () => {
    const app = createApp();
    const owner = await registerAgent(app, 'wsowner@example.test', 'Owner User');
    const admin = await registerAgent(app, 'wsadmin@example.test', 'Admin User');

    const wsRes = await owner.agent
      .post('/api/workspaces')
      .set('Origin', CLIENT_ORIGIN)
      .send({ name: 'Protected Team' });
    const workspaceId = wsRes.body.data.id;

    const invRes = await owner.agent
      .post(`/api/workspaces/${workspaceId}/invitations`)
      .set('Origin', CLIENT_ORIGIN)
      .send({ email: 'wsadmin@example.test', role: 'admin' });
    const invId = invRes.body.data.id;

    await admin.agent
      .post(`/api/invitations/${invId}/accept`)
      .set('Origin', CLIENT_ORIGIN);

    const demoteRes = await admin.agent
      .put(`/api/workspaces/${workspaceId}/members/${owner.user.id}`)
      .set('Origin', CLIENT_ORIGIN)
      .send({ role: 'member' });
    expect(demoteRes.status).toBe(400);
    expect(demoteRes.body.message).toMatch(/owner/i);

    const removeRes = await admin.agent
      .delete(`/api/workspaces/${workspaceId}/members/${owner.user.id}`)
      .set('Origin', CLIENT_ORIGIN);
    expect(removeRes.status).toBe(400);
    expect(removeRes.body.message).toMatch(/owner/i);
  });

  it('cleans up orphaned comments, activities, subtasks, and dependencies on task delete', async () => {
    const app = createApp();
    const { agent } = await registerAgent(app, 'cascade@example.test', 'Cascade User');

    const parentRes = await agent
      .post('/api/tasks')
      .set('Origin', CLIENT_ORIGIN)
      .send({ title: 'Parent', description: 'Parent desc' });
    const parentId = parentRes.body.data._id;

    const childRes = await agent
      .post('/api/tasks')
      .set('Origin', CLIENT_ORIGIN)
      .send({ title: 'Child', description: 'Child desc', parentTask: parentId, dependencies: [parentId] });
    const childId = childRes.body.data._id;

    await agent
      .post(`/api/tasks/${parentId}/comments`)
      .set('Origin', CLIENT_ORIGIN)
      .send({ content: 'Temporary comment' });

    const delRes = await agent.delete(`/api/tasks/${parentId}`).set('Origin', CLIENT_ORIGIN);
    expect(delRes.status).toBe(200);

    expect(await TaskComment.countDocuments({ task: parentId })).toBe(0);
    expect(await TaskActivity.countDocuments({ task: parentId })).toBe(0);
    const updatedChild = await Task.findById(childId);
    expect(updatedChild.parentTask).toBeNull();
    expect(updatedChild.dependencies).toHaveLength(0);
  });

  it('maps analytics ?days= parameter and AI provider HTTP errors properly', async () => {
    const app = createApp();
    const { agent } = await registerAgent(app, 'analytics.days@example.test', 'Analytics User');

    const res = await agent.get('/api/analytics/overview?days=14');
    expect(res.status).toBe(200);
    expect(res.body.data.completionTrend).toHaveLength(14);

    await expect(
      generateAiText(
        { systemPrompt: 'sys', userPrompt: 'usr' },
        {
          env: { AI_PROVIDER: 'openai', AI_API_KEY: 'test-key', AI_BASE_URL: 'https://example.test/v1/' },
          fetchImpl: async () => ({ ok: false, status: 429 })
        }
      )
    ).rejects.toMatchObject({ statusCode: 429 });
  });
});
