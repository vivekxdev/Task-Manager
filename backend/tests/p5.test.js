import { describe, expect, it } from 'vitest';
import supertest from 'supertest';
import { createApp } from '../src/app.js';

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

describe('P5 analytics API', () => {
  it('returns workspace-scoped real analytics and blocks non-members', async () => {
    const owner = await registerUser('Owner', 'p5.owner@example.test');
    const outsider = await registerUser('Outsider', 'p5.out@example.test');

    const wsRes = await client()
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({ name: 'Analytics WS' });
    const wsId = wsRes.body.data.id;

    const projRes = await client()
      .post(`/api/workspaces/${wsId}/projects`)
      .set('Cookie', owner.cookie)
      .send({ name: 'Core Platform' });
    const projectId = projRes.body.data.id;

    await client().post('/api/tasks').set('Cookie', owner.cookie).send({
      title: 'Overdue urgent',
      description: 'Fix now',
      priority: 'urgent',
      status: 'in_progress',
      dueDate: '2024-01-10',
      workspace: wsId,
      project: projectId
    });
    await client().post('/api/tasks').set('Cookie', owner.cookie).send({
      title: 'Done task',
      description: 'Shipped',
      priority: 'medium',
      status: 'completed',
      workspace: wsId,
      project: projectId
    });

    // Outsider isolated
    expect((await client()
      .get(`/api/analytics/overview?workspace=${wsId}`)
      .set('Cookie', outsider.cookie)).status).toBe(404);

    const res = await client()
      .get(`/api/analytics/overview?workspace=${wsId}`)
      .set('Cookie', owner.cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.summary).toMatchObject({
      totalTasks: 2,
      completedTasks: 1,
      inProgressTasks: 1,
      overdueTasks: 1,
      urgentOpenTasks: 1,
      completionRate: 50
    });
    expect(res.body.data.projectProgress).toEqual([
      expect.objectContaining({ name: 'Core Platform', progress: 50 })
    ]);
    expect(res.body.data.overdueTasksList).toHaveLength(1);
    expect(res.body.data.completionTrend).toHaveLength(7);
    expect(res.body.data.workloadDistribution[0]).toMatchObject({
      name: 'Owner',
      assignedTasks: 2,
      completedTasks: 1,
      openTasks: 1
    });
  });
});
