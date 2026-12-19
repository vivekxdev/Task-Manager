import { describe, expect, it } from 'vitest';
import supertest from 'supertest';
import { createApp } from '../src/app.js';
import Task from '../src/models/Task.js';
import User from '../src/models/User.js';
import { ensurePersonalWorkspace } from '../src/services/workspaceService.js';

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

describe('P1 workspaces, RBAC, invitations, and projects', () => {
  it('auto-creates a personal default workspace on registration and backfills legacy tasks', async () => {
    const alice = await registerUser('Alice', 'alice.p1@example.test');
    expect(alice.user.defaultWorkspace).toBeTruthy();

    const listRes = await client().get('/api/workspaces').set('Cookie', alice.cookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0]).toMatchObject({
      isPersonal: true,
      isDefault: true,
      role: 'admin',
      memberCount: 1,
      projectCount: 0
    });

    // Simulate legacy task created before P1 with workspace: null
    const legacy = await Task.create({
      title: 'Legacy task',
      description: 'Created before workspaces',
      user: alice.user.id,
      workspace: null
    });
    const userDoc = await User.findById(alice.user.id);
    await ensurePersonalWorkspace(userDoc);
    const reloaded = await Task.findById(legacy._id);
    expect(reloaded.workspace.toString()).toBe(alice.user.defaultWorkspace);
  });

  it('creates, updates, sets default, and archives non-personal workspaces', async () => {
    const alice = await registerUser('Alice', 'ws.crud@example.test');

    const createRes = await client()
      .post('/api/workspaces')
      .set('Cookie', alice.cookie)
      .send({ name: 'Engineering', description: 'Core product team' });
    expect(createRes.status).toBe(201);
    const wsId = createRes.body.data.id;

    const updateRes = await client()
      .put(`/api/workspaces/${wsId}`)
      .set('Cookie', alice.cookie)
      .send({ name: 'Engineering Team' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Engineering Team');

    const setDefaultRes = await client()
      .post(`/api/workspaces/${wsId}/default`)
      .set('Cookie', alice.cookie);
    expect(setDefaultRes.status).toBe(200);
    expect(setDefaultRes.body.data.defaultWorkspace).toBe(wsId);

    // Cannot archive personal workspace
    const archivePersonalRes = await client()
      .delete(`/api/workspaces/${alice.user.defaultWorkspace}`)
      .set('Cookie', alice.cookie);
    expect(archivePersonalRes.status).toBe(400);

    // Can archive team workspace
    const archiveRes = await client()
      .delete(`/api/workspaces/${wsId}`)
      .set('Cookie', alice.cookie);
    expect(archiveRes.status).toBe(200);

    const listAfter = await client().get('/api/workspaces').set('Cookie', alice.cookie);
    expect(listAfter.body.data.some((w) => w.id === wsId)).toBe(false);
  });

  it('enforces full invitation lifecycle, RBAC, and tenant isolation', async () => {
    const admin = await registerUser('Admin', 'admin.rbac@example.test');
    const manager = await registerUser('Manager', 'manager.rbac@example.test');
    const member = await registerUser('Member', 'member.rbac@example.test');
    const outsider = await registerUser('Outsider', 'outsider.rbac@example.test');

    const wsRes = await client()
      .post('/api/workspaces')
      .set('Cookie', admin.cookie)
      .send({ name: 'Acme Workspace' });
    const wsId = wsRes.body.data.id;

    // Outsider cannot read or access workspace
    expect((await client().get(`/api/workspaces/${wsId}`).set('Cookie', outsider.cookie)).status).toBe(404);
    expect((await client().get(`/api/workspaces/${wsId}/members`).set('Cookie', outsider.cookie)).status).toBe(404);
    expect((await client().get(`/api/workspaces/${wsId}/projects`).set('Cookie', outsider.cookie)).status).toBe(404);

    // Invite manager and member
    const invMgr = await client()
      .post(`/api/workspaces/${wsId}/invitations`)
      .set('Cookie', admin.cookie)
      .send({ email: manager.user.email, role: 'manager' });
    expect(invMgr.status).toBe(201);

    // Duplicate pending invitation rejected
    const dupInv = await client()
      .post(`/api/workspaces/${wsId}/invitations`)
      .set('Cookie', admin.cookie)
      .send({ email: manager.user.email, role: 'member' });
    expect(dupInv.status).toBe(409);

    const invMem = await client()
      .post(`/api/workspaces/${wsId}/invitations`)
      .set('Cookie', admin.cookie)
      .send({ email: member.user.email, role: 'member' });
    expect(invMem.status).toBe(201);

    // Manager sees and accepts invitation
    const myInv = await client().get('/api/invitations').set('Cookie', manager.cookie);
    expect(myInv.body.data).toHaveLength(1);
    expect((await client().post(`/api/invitations/${invMgr.body.data.id}/accept`).set('Cookie', manager.cookie)).status).toBe(200);
    expect((await client().post(`/api/invitations/${invMem.body.data.id}/accept`).set('Cookie', member.cookie)).status).toBe(200);

    // Reject flow
    const invOut = await client()
      .post(`/api/workspaces/${wsId}/invitations`)
      .set('Cookie', admin.cookie)
      .send({ email: outsider.user.email, role: 'member' });
    expect((await client().post(`/api/invitations/${invOut.body.data.id}/reject`).set('Cookie', outsider.cookie)).status).toBe(200);
    expect((await client().get(`/api/workspaces/${wsId}`).set('Cookie', outsider.cookie)).status).toBe(404);

    // Manager cannot invite admin/manager or edit workspace settings
    expect((await client()
      .post(`/api/workspaces/${wsId}/invitations`)
      .set('Cookie', manager.cookie)
      .send({ email: 'new.mgr@example.test', role: 'manager' })).status).toBe(403);
    expect((await client()
      .put(`/api/workspaces/${wsId}`)
      .set('Cookie', manager.cookie)
      .send({ name: 'Renamed' })).status).toBe(403);

    // Manager CAN invite member and revoke it
    const mgrInv = await client()
      .post(`/api/workspaces/${wsId}/invitations`)
      .set('Cookie', manager.cookie)
      .send({ email: 'helper@example.test', role: 'member' });
    expect(mgrInv.status).toBe(201);
    expect((await client()
      .delete(`/api/workspaces/${wsId}/invitations/${mgrInv.body.data.id}`)
      .set('Cookie', manager.cookie)).status).toBe(200);

    // Member cannot invite or remove other members
    expect((await client()
      .post(`/api/workspaces/${wsId}/invitations`)
      .set('Cookie', member.cookie)
      .send({ email: 'x@example.test', role: 'member' })).status).toBe(403);
    expect((await client()
      .delete(`/api/workspaces/${wsId}/members/${manager.user.id}`)
      .set('Cookie', member.cookie)).status).toBe(403);

    // Cannot demote or remove last admin
    expect((await client()
      .put(`/api/workspaces/${wsId}/members/${admin.user.id}`)
      .set('Cookie', admin.cookie)
      .send({ role: 'member' })).status).toBe(400);
    expect((await client()
      .delete(`/api/workspaces/${wsId}/members/${admin.user.id}`)
      .set('Cookie', admin.cookie)).status).toBe(400);

    // Admin creates project, member cannot
    expect((await client()
      .post(`/api/workspaces/${wsId}/projects`)
      .set('Cookie', member.cookie)
      .send({ name: 'Blocked' })).status).toBe(403);

    // Reject assigning non-workspace member to project
    expect((await client()
      .post(`/api/workspaces/${wsId}/projects`)
      .set('Cookie', manager.cookie)
      .send({ name: 'Bad Members', members: [outsider.user.id] })).status).toBe(400);

    const projRes = await client()
      .post(`/api/workspaces/${wsId}/projects`)
      .set('Cookie', manager.cookie)
      .send({
        name: 'Launch Website',
        description: 'v1 marketing site',
        deadline: '2027-02-01',
        members: [admin.user.id, manager.user.id, member.user.id]
      });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.id;

    // Tasks inside project & workspace
    const adminTask = await client()
      .post('/api/tasks')
      .set('Cookie', admin.cookie)
      .send({
        title: 'Write copy',
        description: 'Landing page copy',
        status: 'completed',
        workspace: wsId,
        project: projectId
      });
    expect(adminTask.status).toBe(201);

    const memberTask = await client()
      .post('/api/tasks')
      .set('Cookie', member.cookie)
      .send({
        title: 'Build hero',
        description: 'Responsive hero section',
        status: 'todo',
        workspace: wsId,
        project: projectId
      });
    expect(memberTask.status).toBe(201);

    // Outsider cannot see or use cross-workspace project or task
    expect((await client()
      .get(`/api/tasks?workspace=${wsId}`)
      .set('Cookie', outsider.cookie)).status).toBe(404);
    expect((await client()
      .get(`/api/tasks?project=${projectId}`)
      .set('Cookie', outsider.cookie)).status).toBe(404);
    expect((await client()
      .get(`/api/tasks/dashboard?workspace=${wsId}`)
      .set('Cookie', outsider.cookie)).status).toBe(404);
    expect((await client()
      .post('/api/tasks')
      .set('Cookie', outsider.cookie)
      .send({ title: 'Intrude', description: 'Nope', project: projectId })).status).toBe(404);

    // Member cannot delete admin's task, but manager can
    expect((await client()
      .delete(`/api/tasks/${adminTask.body.data._id}`)
      .set('Cookie', member.cookie)).status).toBe(403);
    // Member CAN update team task
    expect((await client()
      .put(`/api/tasks/${adminTask.body.data._id}`)
      .set('Cookie', member.cookie)
      .send({ status: 'completed' })).status).toBe(200);
    // Member CAN delete own task
    expect((await client()
      .delete(`/api/tasks/${memberTask.body.data._id}`)
      .set('Cookie', member.cookie)).status).toBe(200);

    // Project progress & workspace dashboard reflect 1/1 completed = 100%
    const projDetail = await client()
      .get(`/api/workspaces/${wsId}/projects/${projectId}`)
      .set('Cookie', member.cookie);
    expect(projDetail.status).toBe(200);
    expect(projDetail.body.data.stats).toMatchObject({
      totalTasks: 1,
      completedTasks: 1,
      progress: 100
    });

    const wsDash = await client()
      .get(`/api/tasks/dashboard?workspace=${wsId}`)
      .set('Cookie', manager.cookie);
    expect(wsDash.status).toBe(200);
    expect(wsDash.body.data.totalTasks).toBe(1);
    expect(wsDash.body.data.completedTasks).toBe(1);

    // Archive project
    expect((await client()
      .delete(`/api/workspaces/${wsId}/projects/${projectId}`)
      .set('Cookie', manager.cookie)).status).toBe(200);
    const activeProjs = await client()
      .get(`/api/workspaces/${wsId}/projects`)
      .set('Cookie', admin.cookie);
    expect(activeProjs.body.data).toHaveLength(0);
    const allProjs = await client()
      .get(`/api/workspaces/${wsId}/projects?includeArchived=true`)
      .set('Cookie', admin.cookie);
    expect(allProjs.body.data).toHaveLength(1);
  });
});
