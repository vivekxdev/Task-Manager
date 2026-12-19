import http from 'node:http';
import { describe, expect, it } from 'vitest';
import supertest from 'supertest';
import { createApp } from '../src/app.js';
import { closeSocketServer, initSocketServer } from '../src/realtime/socketServer.js';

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

describe('P3 notifications and real-time socket server', () => {
  it('delivers notifications respecting user preferences and isolates ownership', async () => {
    const owner = await registerUser('Owner', 'p3.owner@example.test');
    const teammate = await registerUser('Teammate', 'p3.team@example.test');

    const wsRes = await client()
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({ name: 'Live Team' });
    const wsId = wsRes.body.data.id;

    // Invite triggers notification for existing user
    const invRes = await client()
      .post(`/api/workspaces/${wsId}/invitations`)
      .set('Cookie', owner.cookie)
      .send({ email: teammate.user.email, role: 'member' });
    await client()
      .post(`/api/invitations/${invRes.body.data.id}/accept`)
      .set('Cookie', teammate.cookie);

    // Assigning task triggers task_assigned notification
    const taskRes = await client()
      .post('/api/tasks')
      .set('Cookie', owner.cookie)
      .send({
        title: 'Build socket layer',
        description: 'Add live updates',
        workspace: wsId,
        assignee: teammate.user.id
      });
    const taskId = taskRes.body.data._id;

    // Comment triggers comment_added notification for teammate
    await client()
      .post(`/api/tasks/${taskId}/comments`)
      .set('Cookie', owner.cookie)
      .send({ content: 'Ping!' });

    const listRes = await client().get('/api/notifications').set('Cookie', teammate.cookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.unreadCount).toBe(3);
    const notifId = listRes.body.data[0].id;

    // Owner cannot mark teammate's notification read
    expect((await client()
      .post(`/api/notifications/${notifId}/read`)
      .set('Cookie', owner.cookie)).status).toBe(404);

    // Teammate marks single & all read
    expect((await client()
      .post(`/api/notifications/${notifId}/read`)
      .set('Cookie', teammate.cookie)).status).toBe(200);
    const afterOne = await client().get('/api/notifications').set('Cookie', teammate.cookie);
    expect(afterOne.body.unreadCount).toBe(2);

    expect((await client()
      .post('/api/notifications/read-all')
      .set('Cookie', teammate.cookie)).status).toBe(200);
    const afterAll = await client().get('/api/notifications').set('Cookie', teammate.cookie);
    expect(afterAll.body.unreadCount).toBe(0);

    // Disable taskAssigned preference -> suppresses notification
    const prefRes = await client()
      .put('/api/notifications/preferences')
      .set('Cookie', teammate.cookie)
      .send({ taskAssigned: false });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.data.taskAssigned).toBe(false);

    await client()
      .post('/api/tasks')
      .set('Cookie', owner.cookie)
      .send({
        title: 'Muted task',
        description: 'No notification expected',
        workspace: wsId,
        assignee: teammate.user.id
      });

    const afterMuted = await client().get('/api/notifications').set('Cookie', teammate.cookie);
    expect(afterMuted.body.unreadCount).toBe(0);
  });

  it('initializes and cleanly shuts down Socket.IO server attached to HTTP server', async () => {
    const server = http.createServer(app);
    const io = initSocketServer(server);
    expect(io).toBeTruthy();
    await closeSocketServer();
    await new Promise((resolve) => server.close(resolve));
  });
});
