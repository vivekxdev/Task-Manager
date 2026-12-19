import { describe, expect, it } from 'vitest';
import supertest from 'supertest';
import { createApp } from '../src/app.js';
import { createUploadSignature, isAllowedAttachmentUrl } from '../src/services/cloudinaryService.js';

const app = createApp({
  rateLimits: {
    login: { windowMs: 60_000, max: 1000, message: 'Too many login attempts.' },
    register: { windowMs: 60_000, max: 1000, message: 'Too many registration attempts.' },
    api: { windowMs: 60_000, max: 5000, message: 'Too many requests.' }
  }
});

const ORIGIN = process.env.CLIENT_URL;
const client = () => {
  const agent = supertest(app);
  return new Proxy(agent, {
    get(target, prop, receiver) {
      const val = Reflect.get(target, prop, receiver);
      if (['get', 'post', 'put', 'patch', 'delete'].includes(prop)) {
        return (...args) => val.apply(target, args).set('Origin', ORIGIN);
      }
      return typeof val === 'function' ? val.bind(target) : val;
    }
  });
};

const registerUser = async (name, email) => {
  const res = await client().post('/api/auth/register').send({
    name,
    email,
    password: 'secure-password'
  });
  return {
    user: res.body.user,
    cookie: res.headers['set-cookie'][0].split(';')[0]
  };
};

describe('P2 advanced task management APIs', () => {
  it('supports assignee, labels, subtasks, dependencies, comments, activity, and attachment guards', async () => {
    const owner = await registerUser('Owner', 'p2.owner@example.test');
    const teammate = await registerUser('Teammate', 'p2.team@example.test');
    const outsider = await registerUser('Outsider', 'p2.out@example.test');

    const wsRes = await client()
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({ name: 'P2 Workspace' });
    const wsId = wsRes.body.data.id;

    const inv = await client()
      .post(`/api/workspaces/${wsId}/invitations`)
      .set('Cookie', owner.cookie)
      .send({ email: teammate.user.email, role: 'member' });
    await client()
      .post(`/api/invitations/${inv.body.data.id}/accept`)
      .set('Cookie', teammate.cookie);

    // Reject assigning outsider
    const badAssign = await client()
      .post('/api/tasks')
      .set('Cookie', owner.cookie)
      .send({
        title: 'Bad assign',
        description: 'Should fail',
        workspace: wsId,
        assignee: outsider.user.id
      });
    expect(badAssign.status).toBe(400);

    // Create parent task assigned to teammate with labels
    const parentRes = await client()
      .post('/api/tasks')
      .set('Cookie', owner.cookie)
      .send({
        title: 'Parent Feature',
        description: 'Main epic task',
        workspace: wsId,
        assignee: teammate.user.id,
        labels: ['Backend', 'Q1', 'backend']
      });
    expect(parentRes.status).toBe(201);
    expect(parentRes.body.data.labels).toEqual(['backend', 'q1']);
    const parentId = parentRes.body.data._id;

    // Filter by assignee and label
    const byAssignee = await client()
      .get(`/api/tasks?workspace=${wsId}&assignee=${teammate.user.id}&label=backend`)
      .set('Cookie', owner.cookie);
    expect(byAssignee.status).toBe(200);
    expect(byAssignee.body.total).toBe(1);

    // Create subtask & dependency task
    const subtaskRes = await client()
      .post('/api/tasks')
      .set('Cookie', teammate.cookie)
      .send({
        title: 'Child Step',
        description: 'Subtask step',
        workspace: wsId,
        parentTask: parentId
      });
    expect(subtaskRes.status).toBe(201);
    const subtaskId = subtaskRes.body.data._id;

    const subtasksList = await client()
      .get(`/api/tasks/${parentId}/subtasks`)
      .set('Cookie', owner.cookie);
    expect(subtasksList.body.count).toBe(1);
    expect(subtasksList.body.data[0]._id).toBe(subtaskId);

    // Reject self-parent & self-dependency
    expect((await client()
      .put(`/api/tasks/${parentId}`)
      .set('Cookie', owner.cookie)
      .send({ parentTask: parentId })).status).toBe(400);
    expect((await client()
      .put(`/api/tasks/${parentId}`)
      .set('Cookie', owner.cookie)
      .send({ dependencies: [parentId] })).status).toBe(400);

    // Valid dependency
    expect((await client()
      .put(`/api/tasks/${parentId}`)
      .set('Cookie', owner.cookie)
      .send({ dependencies: [subtaskId] })).status).toBe(200);

    // Comments: add, outsider blocked, non-author member blocked from delete, author can delete
    const commentRes = await client()
      .post(`/api/tasks/${parentId}/comments`)
      .set('Cookie', owner.cookie)
      .send({ content: 'Looks good to start!' });
    expect(commentRes.status).toBe(201);
    const commentId = commentRes.body.data.id;

    expect((await client()
      .get(`/api/tasks/${parentId}/comments`)
      .set('Cookie', outsider.cookie)).status).toBe(404);
    expect((await client()
      .delete(`/api/tasks/${parentId}/comments/${commentId}`)
      .set('Cookie', teammate.cookie)).status).toBe(403);
    expect((await client()
      .delete(`/api/tasks/${parentId}/comments/${commentId}`)
      .set('Cookie', owner.cookie)).status).toBe(200);

    // Activity history logged automatically
    const activityRes = await client()
      .get(`/api/tasks/${parentId}/activities`)
      .set('Cookie', teammate.cookie);
    expect(activityRes.status).toBe(200);
    const actions = activityRes.body.data.map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(['created', 'comment_added', 'comment_deleted', 'dependency_updated']));

    // Attachments: signature returns 503 when Cloudinary unconfigured; rejects non-Cloudinary URL
    const sigRes = await client()
      .post(`/api/tasks/${parentId}/attachments/signature`)
      .set('Cookie', owner.cookie);
    expect(sigRes.status).toBe(503);

    const badUrl = await client()
      .post(`/api/tasks/${parentId}/attachments`)
      .set('Cookie', owner.cookie)
      .send({ publicId: 'x', url: 'https://evil.example/file.png', originalName: 'file.png' });
    expect(badUrl.status).toBe(400);

    const goodAtt = await client()
      .post(`/api/tasks/${parentId}/attachments`)
      .set('Cookie', owner.cookie)
      .send({
        publicId: 'taskflow/demo',
        url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
        originalName: 'sample.jpg',
        mimeType: 'image/jpeg',
        size: 12345
      });
    expect(goodAtt.status).toBe(201);
    expect((await client()
      .delete(`/api/tasks/${parentId}/attachments/${goodAtt.body.data._id}`)
      .set('Cookie', owner.cookie)).status).toBe(200);
  });

  it('generates deterministic Cloudinary upload signatures when configured', () => {
    const env = {
      CLOUDINARY_CLOUD_NAME: 'my-cloud',
      CLOUDINARY_API_KEY: '12345',
      CLOUDINARY_API_SECRET: 'test-secret'
    };
    const sig = createUploadSignature({ folder: 'taskflow-pro/test' }, env);
    expect(sig).toMatchObject({
      cloudName: 'my-cloud',
      apiKey: '12345',
      folder: 'taskflow-pro/test'
    });
    expect(sig.signature).toMatch(/^[a-f0-9]{40}$/);
    expect(isAllowedAttachmentUrl('https://res.cloudinary.com/my-cloud/image/upload/a.png', env)).toBe(true);
    expect(isAllowedAttachmentUrl('https://res.cloudinary.com/other-cloud/image/upload/a.png', env)).toBe(false);
    expect(isAllowedAttachmentUrl('http://res.cloudinary.com/my-cloud/image/upload/a.png', env)).toBe(false);
  });
});
