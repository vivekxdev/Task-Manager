import { describe, expect, it, vi } from 'vitest';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { validateEnv } from '../src/config/env.js';
import Task from '../src/models/Task.js';
import User from '../src/models/User.js';

const app = createApp({
  rateLimits: {
    login: { windowMs: 60_000, max: 1000, message: 'Too many login attempts.' },
    register: { windowMs: 60_000, max: 1000, message: 'Too many registration attempts.' },
    api: { windowMs: 60_000, max: 5000, message: 'Too many requests.' }
  }
});
const FRONTEND_ORIGIN = process.env.CLIENT_URL;
const request = (appInstance) => {
  const client = supertest(appInstance);
  return new Proxy(client, {
    get(target, property, receiver) {
      const method = Reflect.get(target, property, receiver);
      if (['get', 'post', 'put', 'patch', 'delete', 'options'].includes(property)) {
        return (...args) => method.apply(target, args).set('Origin', FRONTEND_ORIGIN);
      }
      return typeof method === 'function' ? method.bind(target) : method;
    }
  });
};

const registerUser = async (email) => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'secure-password' });

  return {
    ...response.body,
    cookie: response.headers['set-cookie']?.[0]?.split(';')[0]
  };
};

const createTask = (cookie, task = {}) => request(app)
  .post('/api/tasks')
  .set('Cookie', cookie)
  .send({
    title: 'Regression task',
    description: 'Task created by an API regression test',
    ...task
  });

describe('authentication API', () => {
  it('registers a user with a secure HTTP-only cookie and safe response body', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: 'register@example.test', password: 'secure-password' });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe('register@example.test');
    expect(response.body).not.toHaveProperty('token');
    expect(response.body.user).not.toHaveProperty('password');
    expect(response.headers['set-cookie'][0]).toMatch(/^token=[^;]+;.*HttpOnly/);
    expect(response.headers['set-cookie'][0]).toContain('Path=/');
    expect(response.headers['set-cookie'][0]).toContain('SameSite=Lax');
    expect(response.headers['set-cookie'][0]).toContain('Max-Age=');
  });

  it('rejects duplicate email addresses', async () => {
    await registerUser('duplicate@example.test');

    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Another User', email: 'duplicate@example.test', password: 'secure-password' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      success: false,
      message: 'An account with this email already exists'
    });
  });

  it('logs in with valid credentials', async () => {
    await registerUser('login@example.test');

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.test', password: 'secure-password' });

    expect(response.status).toBe(200);
    expect(response.body).not.toHaveProperty('token');
    expect(response.body.user).not.toHaveProperty('password');
    expect(response.headers['set-cookie'][0]).toMatch(/^token=[^;]+;.*HttpOnly/);
  });

  it('rejects invalid login credentials', async () => {
    await registerUser('invalid-login@example.test');

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'invalid-login@example.test', password: 'wrong-password' });

    expect(response.status).toBe(401);
  });

  it('rejects unauthenticated access to task routes', async () => {
    const response = await request(app).get('/api/tasks');

    expect(response.status).toBe(401);
  });

  it('rejects invalid session cookies', async () => {
    const response = await request(app)
      .get('/api/tasks')
      .set('Cookie', 'token=invalid-token');

    expect(response.status).toBe(401);
  });

  it('restores an authenticated session through the current-user endpoint', async () => {
    const { cookie } = await registerUser('session@example.test');

    const response = await request(app)
      .get('/api/auth/me')
      .set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body.data.email).toBe('session@example.test');
    expect(response.body.data).not.toHaveProperty('password');
    expect(response.body).not.toHaveProperty('token');
  });

  it('rejects a valid token after its user has been deleted', async () => {
    const { cookie, user } = await registerUser('deleted-user@example.test');
    await User.findByIdAndDelete(user.id);

    const response = await request(app)
      .get('/api/tasks')
      .set('Cookie', cookie);

    expect(response.status).toBe(401);
    expect(response.headers['set-cookie'][0]).toContain('Expires=Thu, 01 Jan 1970');
  });

  it('does not report database lookup failures as authentication failures', async () => {
    const { cookie } = await registerUser('database-error@example.test');
    vi.spyOn(User, 'findById').mockRejectedValueOnce(new Error('database unavailable'));

    const response = await request(app)
      .get('/api/tasks')
      .set('Cookie', cookie);

    expect(response.status).toBe(500);
  });

  it('rejects missing and invalid session cookies', async () => {
    const missingCookie = await request(app).get('/api/auth/me');
    const invalidCookie = await request(app)
      .get('/api/auth/me')
      .set('Cookie', 'token=invalid-token');

    expect(missingCookie.status).toBe(401);
    expect(invalidCookie.status).toBe(401);
    expect(invalidCookie.headers['set-cookie'][0]).toContain('Expires=Thu, 01 Jan 1970');
  });

  it('rejects expired session cookies', async () => {
    const { user } = await registerUser('expired-session@example.test');
    const expiredToken = (await import('jsonwebtoken')).default.sign(
      { id: user.id },
      process.env.JWT_SECRET,
      { expiresIn: '-1s' }
    );

    const response = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `token=${expiredToken}`);

    expect(response.status).toBe(401);
    expect(response.headers['set-cookie'][0]).toContain('Expires=Thu, 01 Jan 1970');
  });

  it('clears the session cookie on POST logout and rejects protected access afterward', async () => {
    const client = supertest.agent(app);

    await client.post('/api/auth/register')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ name: 'Logout User', email: 'logout@example.test', password: 'secure-password' })
      .expect(201);
    await client.get('/api/auth/me').set('Origin', FRONTEND_ORIGIN).expect(200);
    const logoutResponse = await client.post('/api/auth/logout').set('Origin', FRONTEND_ORIGIN);
    const protectedResponse = await client.get('/api/auth/me').set('Origin', FRONTEND_ORIGIN);

    expect(logoutResponse.status).toBe(200);
    expect(logoutResponse.headers['set-cookie'][0]).toMatch(/^token=;/);
    expect(logoutResponse.headers['set-cookie'][0]).toContain('Path=/');
    expect(logoutResponse.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(protectedResponse.status).toBe(401);
  });

  it('rejects state-changing requests without an approved origin', async () => {
    const response = await supertest(app)
      .post('/api/auth/logout')
      .send();

    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/Origin header is required/);
  });

  it('allows credentialed CORS only for the configured frontend origin', async () => {
    const allowed = await supertest(app)
      .options('/api/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .set('Access-Control-Request-Method', 'POST');
    const disallowed = await supertest(app)
      .post('/api/auth/logout')
      .set('Origin', 'https://untrusted.example')
      .send();

    expect(allowed.headers['access-control-allow-origin']).toBe(FRONTEND_ORIGIN);
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
    expect(disallowed.status).toBe(403);
  });

  it('sets Secure on production auth cookies', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousSameSite = process.env.AUTH_COOKIE_SAME_SITE;
    process.env.NODE_ENV = 'production';
    delete process.env.AUTH_COOKIE_SAME_SITE;
    try {
      const response = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Production Cookie', email: 'production-cookie@example.test', password: 'secure-password' });

      expect(response.status).toBe(201);
      expect(response.headers['set-cookie'][0]).toContain('Secure');
      expect(response.headers['set-cookie'][0]).toContain('SameSite=None');
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
      if (previousSameSite === undefined) {
        delete process.env.AUTH_COOKIE_SAME_SITE;
      } else {
        process.env.AUTH_COOKIE_SAME_SITE = previousSameSite;
      }
    }
  });
});

describe('task API', () => {
  it('creates a task for the authenticated user', async () => {
    const { cookie, user } = await registerUser('create-task@example.test');

    const response = await createTask(cookie);

    expect(response.status).toBe(201);
    expect(response.body.data.title).toBe('Regression task');
    expect(response.body.data.user).toBe(user.id);
  });

  it('accepts a date-only due date from the existing task form', async () => {
    const { cookie } = await registerUser('due-date@example.test');

    const response = await createTask(cookie, { dueDate: '2026-12-30' });

    expect(response.status).toBe(201);
    expect(response.body.data.dueDate).toContain('2026-12-30');
  });

  it("lists only the authenticated user's tasks", async () => {
    const owner = await registerUser('task-owner@example.test');
    const otherUser = await registerUser('task-other@example.test');
    await createTask(owner.cookie, { title: 'Owner task' });
    await createTask(otherUser.cookie, { title: 'Other user task' });

    const response = await request(app)
      .get('/api/tasks')
      .set('Cookie', owner.cookie);

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.data.map((task) => task.title)).toEqual(['Owner task']);
  });

  it('gets a task by ID', async () => {
    const { cookie } = await registerUser('get-task@example.test');
    const created = await createTask(cookie);

    const response = await request(app)
      .get(`/api/tasks/${created.body.data._id}`)
      .set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body.data._id).toBe(created.body.data._id);
  });

  it('updates an owned task', async () => {
    const { cookie } = await registerUser('update-task@example.test');
    const created = await createTask(cookie);
    const originalCreatedAt = new Date(created.body.data.createdAt);
    await new Promise((resolve) => setTimeout(resolve, 25));

    const response = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .set('Cookie', cookie)
      .send({ title: 'Updated regression task' });

    expect(response.status).toBe(200);
    expect(response.body.data.title).toBe('Updated regression task');
    expect(new Date(response.body.data.createdAt).getTime()).toBe(originalCreatedAt.getTime());
    expect(new Date(response.body.data.updatedAt).getTime()).toBeGreaterThan(originalCreatedAt.getTime());

    const storedTask = await Task.findById(created.body.data._id);
    expect(storedTask.updatedAt.getTime()).toBeGreaterThan(storedTask.createdAt.getTime());
  });

  it('deletes an owned task', async () => {
    const { cookie } = await registerUser('delete-task@example.test');
    const created = await createTask(cookie);

    const response = await request(app)
      .delete(`/api/tasks/${created.body.data._id}`)
      .set('Cookie', cookie);

    expect(response.status).toBe(200);
  });

  it('handles invalid task IDs', async () => {
    const { cookie } = await registerUser('invalid-id@example.test');

    const response = await request(app)
      .get('/api/tasks/not-an-object-id')
      .set('Cookie', cookie);

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'params.id' })
    ]));
  });

  it('rejects invalid task input', async () => {
    const { cookie } = await registerUser('invalid-task@example.test');

    const response = await createTask(cookie, { title: '' });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'body.title' })
    ]));
  });

  it.each([
    [{ title: '   ' }, 'title'],
    [{ description: '   ' }, 'description'],
    [{ title: 't'.repeat(101) }, 'title'],
    [{ description: 'd'.repeat(1001) }, 'description']
  ])('validates task content fields', async (invalidFields, field) => {
    const { cookie } = await registerUser('invalid-content@example.test');

    const response = await createTask(cookie, invalidFields);

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: `body.${field}` })
    ]));
  });

  it('does not allow another user to access a task', async () => {
    const owner = await registerUser('access-owner@example.test');
    const otherUser = await registerUser('access-other@example.test');
    const task = await createTask(owner.cookie);

    const response = await request(app)
      .get(`/api/tasks/${task.body.data._id}`)
      .set('Cookie', otherUser.cookie);

    expect(response.status).toBe(404);
  });

  it('does not allow another user to update a task', async () => {
    const owner = await registerUser('update-owner@example.test');
    const otherUser = await registerUser('update-other@example.test');
    const task = await createTask(owner.cookie);

    const response = await request(app)
      .put(`/api/tasks/${task.body.data._id}`)
      .set('Cookie', otherUser.cookie)
      .send({ title: 'Unauthorized update' });

    expect(response.status).toBe(404);
    const unchanged = await request(app)
      .get(`/api/tasks/${task.body.data._id}`)
      .set('Cookie', owner.cookie);
    expect(unchanged.body.data.title).toBe('Regression task');
  });

  it('does not allow another user to delete a task', async () => {
    const owner = await registerUser('delete-owner@example.test');
    const otherUser = await registerUser('delete-other@example.test');
    const task = await createTask(owner.cookie);

    const response = await request(app)
      .delete(`/api/tasks/${task.body.data._id}`)
      .set('Cookie', otherUser.cookie);

    expect(response.status).toBe(404);
    const stillExists = await request(app)
      .get(`/api/tasks/${task.body.data._id}`)
      .set('Cookie', owner.cookie);
    expect(stillExists.status).toBe(200);
  });

  it('does not allow task ownership to change through the request body', async () => {
    const owner = await registerUser('ownership-owner@example.test');
    const otherUser = await registerUser('ownership-other@example.test');
    const task = await createTask(owner.cookie);

    const response = await request(app)
      .put(`/api/tasks/${task.body.data._id}`)
      .set('Cookie', owner.cookie)
      .send({ user: otherUser.user.id });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ message: 'Request must contain only editable task fields' })
    ]));

    const unchanged = await request(app)
      .get(`/api/tasks/${task.body.data._id}`)
      .set('Cookie', owner.cookie);
    expect(unchanged.body.data.user).toBe(owner.user.id);
  });

  it('returns the total count and requested pagination values', async () => {
    const { cookie } = await registerUser('pagination@example.test');
    await Promise.all(
      Array.from({ length: 12 }, (_, index) => createTask(cookie, { title: `Page task ${index}` }))
    );

    const response = await request(app)
      .get('/api/tasks?page=2&limit=5')
      .set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(12);
    expect(response.body.count).toBe(5);
    expect(response.body.pagination).toEqual({ page: 2, limit: 5, total: 12, totalPages: 3 });
  });

  it('returns an empty result with zero total pages', async () => {
    const { cookie } = await registerUser('empty-page@example.test');

    const response = await request(app)
      .get('/api/tasks')
      .set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(0);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0
    });
  });

  it.each([
    'page=invalid',
    'page=0',
    'page=-1',
    'page=1.5',
    'page=Infinity',
    'page=9007199254740991&limit=100',
    'limit=invalid',
    'limit=0',
    'limit=-1',
    'limit=1.5',
    'limit=101',
    'limit=1000000',
    'limit=Infinity'
  ])('rejects invalid pagination parameters: %s', async (query) => {
    const { cookie } = await registerUser('bad-page@example.test');

    const response = await request(app)
      .get(`/api/tasks?${query}`)
      .set('Cookie', cookie);

    expect(response.status).toBe(400);
    expect(response.body.errors.length).toBeGreaterThan(0);
  });

  it('treats regex metacharacters as literal search text', async () => {
    const { cookie } = await registerUser('literal-search@example.test');
    await createTask(cookie, { title: 'Find a.b exactly' });
    await createTask(cookie, { title: 'Find axb instead' });

    const response = await request(app)
      .get('/api/tasks?search=a.b')
      .set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body.data.map((task) => task.title)).toEqual(['Find a.b exactly']);
  });

  it('ignores a search string that contains only whitespace', async () => {
    const { cookie } = await registerUser('empty-search@example.test');
    await createTask(cookie);

    const response = await request(app)
      .get('/api/tasks?search=%20%20')
      .set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
  });

  it('rejects search strings longer than 100 characters', async () => {
    const { cookie } = await registerUser('long-search@example.test');
    const search = new URLSearchParams({ search: 'x'.repeat(101) });

    const response = await request(app)
      .get(`/api/tasks?${search}`)
      .set('Cookie', cookie);

    expect(response.status).toBe(400);
  });

  it('sorts by an allowlisted task field and preserves the ascending field default', async () => {
    const { cookie } = await registerUser('sorting@example.test');
    await createTask(cookie, { title: 'B task' });
    await createTask(cookie, { title: 'A task' });

    const response = await request(app)
      .get('/api/tasks?sortBy=title')
      .set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body.data.map((task) => task.title)).toEqual(['A task', 'B task']);
  });

  it.each([
    'sortBy=owner',
    'sortBy=%24where',
    'sortOrder=sideways'
  ])('rejects unsupported sort input: %s', async (query) => {
    const { cookie } = await registerUser('bad-sort@example.test');

    const response = await request(app)
      .get(`/api/tasks?${query}`)
      .set('Cookie', cookie);

    expect(response.status).toBe(400);
    expect(response.body.errors.length).toBeGreaterThan(0);
  });

  it('rejects unsupported task fields and invalid task values', async () => {
    const { cookie } = await registerUser('invalid-fields@example.test');
    const response = await createTask(cookie, {
      user: '507f1f77bcf86cd799439011',
      status: 'blocked',
      priority: 'critical',
      dueDate: 'not-a-date'
    });

    expect(response.status).toBe(400);
    expect(response.body.errors.length).toBeGreaterThan(0);
    expect(response.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'body.priority' })
    ]));
  });

  it('creates a task with urgent priority', async () => {
    const { cookie } = await registerUser('urgent-create@example.test');

    const response = await createTask(cookie, { priority: 'urgent' });

    expect(response.status).toBe(201);
    expect(response.body.data.priority).toBe('urgent');
    const storedTask = await Task.findById(response.body.data._id);
    expect(storedTask.priority).toBe('urgent');
  });

  it('updates an owned task to urgent priority', async () => {
    const { cookie } = await registerUser('urgent-update@example.test');
    const created = await createTask(cookie, { priority: 'medium' });

    const response = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .set('Cookie', cookie)
      .send({ priority: 'urgent' });

    expect(response.status).toBe(200);
    expect(response.body.data.priority).toBe('urgent');
    const storedTask = await Task.findById(created.body.data._id);
    expect(storedTask.priority).toBe('urgent');
  });

  it('filters tasks by urgent priority for only the authenticated user', async () => {
    const owner = await registerUser('urgent-filter-owner@example.test');
    const otherUser = await registerUser('urgent-filter-other@example.test');
    await createTask(owner.cookie, { title: 'Owner urgent task', priority: 'urgent' });
    await createTask(owner.cookie, { title: 'Owner high task', priority: 'high' });
    await createTask(otherUser.cookie, { title: 'Other user urgent task', priority: 'urgent' });

    const response = await request(app)
      .get('/api/tasks?priority=urgent')
      .set('Cookie', owner.cookie);

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.data.map((task) => task.title)).toEqual(['Owner urgent task']);
  });

  it('rejects invalid priority values on create, update, and list queries', async () => {
    const { cookie } = await registerUser('invalid-priority@example.test');
    const created = await createTask(cookie, { priority: 'high' });

    const createResponse = await createTask(cookie, { priority: 'critical' });
    const updateResponse = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .set('Cookie', cookie)
      .send({ priority: 'critical' });
    const listResponse = await request(app)
      .get('/api/tasks?priority=critical')
      .set('Cookie', cookie);

    expect(createResponse.status).toBe(400);
    expect(createResponse.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'body.priority' })
    ]));
    expect(updateResponse.status).toBe(400);
    expect(updateResponse.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'body.priority' })
    ]));
    expect(listResponse.status).toBe(400);
    expect(listResponse.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'query.priority' })
    ]));
  });

  it('clears an existing dueDate when updated with null and removes it from overdue counts', async () => {
    const { cookie } = await registerUser('clear-due-date@example.test');
    const created = await createTask(cookie, { dueDate: '2024-01-15' });

    const beforeStats = await request(app)
      .get('/api/tasks/dashboard')
      .set('Cookie', cookie);
    expect(beforeStats.body.data.overdueTasks).toBe(1);

    const updateResponse = await request(app)
      .put(`/api/tasks/${created.body.data._id}`)
      .set('Cookie', cookie)
      .send({ dueDate: null });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data.dueDate).toBeNull();

    const storedTask = await Task.findById(created.body.data._id);
    expect(storedTask.dueDate).toBeNull();

    const afterStats = await request(app)
      .get('/api/tasks/dashboard')
      .set('Cookie', cookie);
    expect(afterStats.body.data.overdueTasks).toBe(0);
  });

  it('filters pending tasks to include both todo and in_progress tasks for the authenticated user', async () => {
    const owner = await registerUser('pending-owner@example.test');
    const otherUser = await registerUser('pending-other@example.test');
    await createTask(owner.cookie, { title: 'Todo task', status: 'todo' });
    await createTask(owner.cookie, { title: 'Active task', status: 'in_progress' });
    await createTask(owner.cookie, { title: 'Done task', status: 'completed' });
    await createTask(otherUser.cookie, { title: 'Other todo task', status: 'todo' });

    const response = await request(app)
      .get('/api/tasks?status=pending')
      .set('Cookie', owner.cookie);

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(2);
    expect(response.body.data.map((task) => task.title).sort()).toEqual(['Active task', 'Todo task']);
  });

  it('filters overdue tasks and excludes completed, future, and undated tasks', async () => {
    const owner = await registerUser('overdue-owner@example.test');
    const otherUser = await registerUser('overdue-other@example.test');
    const pastDue = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const futureDue = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    await createTask(owner.cookie, { title: 'Overdue todo', status: 'todo', dueDate: pastDue });
    await createTask(owner.cookie, { title: 'Overdue active', status: 'in_progress', dueDate: pastDue });
    await createTask(owner.cookie, { title: 'Completed past due', status: 'completed', dueDate: pastDue });
    await createTask(owner.cookie, { title: 'Future todo', status: 'todo', dueDate: futureDue });
    await createTask(owner.cookie, { title: 'No due date', status: 'todo' });
    await createTask(otherUser.cookie, { title: 'Other overdue', status: 'todo', dueDate: pastDue });

    const overdueResponse = await request(app)
      .get('/api/tasks?overdue=true')
      .set('Cookie', owner.cookie);

    expect(overdueResponse.status).toBe(200);
    expect(overdueResponse.body.total).toBe(2);
    expect(overdueResponse.body.data.map((task) => task.title).sort()).toEqual(['Overdue active', 'Overdue todo']);

    const notOverdueResponse = await request(app)
      .get('/api/tasks?overdue=false')
      .set('Cookie', owner.cookie);

    expect(notOverdueResponse.status).toBe(200);
    expect(notOverdueResponse.body.total).toBe(3);
    expect(notOverdueResponse.body.data.map((task) => task.title).sort()).toEqual([
      'Completed past due',
      'Future todo',
      'No due date'
    ]);
  });

  it('handles overdue filter combined with status and search queries safely', async () => {
    const owner = await registerUser('overdue-combo@example.test');
    const pastDue = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const futureDue = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    await createTask(owner.cookie, { title: 'Alpha overdue', status: 'todo', dueDate: pastDue });
    await createTask(owner.cookie, { title: 'Alpha future', status: 'todo', dueDate: futureDue });
    await createTask(owner.cookie, { title: 'Alpha done', status: 'completed', dueDate: pastDue });

    const completedOverdue = await request(app)
      .get('/api/tasks?overdue=true&status=completed')
      .set('Cookie', owner.cookie);
    expect(completedOverdue.status).toBe(200);
    expect(completedOverdue.body.total).toBe(0);

    const pendingOverdue = await request(app)
      .get('/api/tasks?overdue=true&status=pending')
      .set('Cookie', owner.cookie);
    expect(pendingOverdue.status).toBe(200);
    expect(pendingOverdue.body.data.map((task) => task.title)).toEqual(['Alpha overdue']);

    const searchNotOverdue = await request(app)
      .get('/api/tasks?overdue=false&search=Alpha')
      .set('Cookie', owner.cookie);
    expect(searchNotOverdue.status).toBe(200);
    expect(searchNotOverdue.body.data.map((task) => task.title).sort()).toEqual(['Alpha done', 'Alpha future']);
  });

  it('rejects invalid overdue query values', async () => {
    const { cookie } = await registerUser('bad-overdue@example.test');

    const response = await request(app)
      .get('/api/tasks?overdue=maybe')
      .set('Cookie', cookie);

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'query.overdue' })
    ]));
  });

  it('counts dashboard tasks and priorities for only the authenticated user', async () => {
    const user = await registerUser('dashboard-counts@example.test');
    const otherUser = await registerUser('dashboard-other@example.test');
    const pastDue = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();

    await createTask(user.cookie, { status: 'todo', priority: 'low', dueDate: pastDue });
    await createTask(user.cookie, { status: 'in_progress', priority: 'medium' });
    await createTask(user.cookie, { status: 'completed', priority: 'high', dueDate: pastDue });
    await createTask(user.cookie, { status: 'todo', priority: 'urgent' });
    await createTask(otherUser.cookie, { status: 'todo', priority: 'urgent', dueDate: pastDue });

    const response = await request(app)
      .get('/api/tasks/dashboard')
      .set('Cookie', user.cookie);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      totalTasks: 4,
      todoTasks: 2,
      inProgressTasks: 1,
      completedTasks: 1,
      pendingTasks: 3,
      lowPriorityTasks: 1,
      mediumPriorityTasks: 1,
      highPriorityTasks: 1,
      urgentPriorityTasks: 1,
      overdueTasks: 1
    });
    expect(response.body.data.recentTasks).toHaveLength(4);
    expect(response.body.data.recentTasks.every((task) => task.user === user.user.id)).toBe(true);
  });

  it('returns zeroed dashboard statistics for users without tasks', async () => {
    const { cookie } = await registerUser('empty-dashboard@example.test');

    const response = await request(app)
      .get('/api/tasks/dashboard')
      .set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      totalTasks: 0,
      todoTasks: 0,
      inProgressTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      lowPriorityTasks: 0,
      mediumPriorityTasks: 0,
      highPriorityTasks: 0,
      urgentPriorityTasks: 0,
      overdueTasks: 0,
      recentTasks: []
    });
  });
});

describe('security and reliability hardening', () => {
  it('sets HTTP security headers and removes X-Powered-By', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(response.headers['x-dns-prefetch-control']).toBe('off');
    expect(response.headers['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
    expect(response.headers['content-security-policy']).toBe("default-src 'none'; frame-ancestors 'none'");
    expect(response.headers['cross-origin-resource-policy']).toBe('same-site');
  });

  it('sets Strict-Transport-Security in production', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const response = await request(app).get('/api/health');
      expect(response.headers['strict-transport-security']).toBe('max-age=15552000; includeSubDomains');
      expect(response.headers['cross-origin-resource-policy']).toBe('cross-origin');
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
    }
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: 'Route not found'
    });
  });

  it('returns 400 for malformed JSON payloads', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken"');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      message: 'Invalid JSON payload'
    });
  });

  it('returns 413 for oversized request payloads', async () => {
    const { cookie } = await registerUser('oversized@example.test');
    const hugeDescription = 'x'.repeat(120 * 1024);

    const response = await request(app)
      .post('/api/tasks')
      .set('Cookie', cookie)
      .send({ title: 'Huge task', description: hugeDescription });

    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      success: false,
      message: 'Request payload is too large'
    });
  });

  it('sanitizes unexpected 500 error details in production', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const { cookie } = await registerUser('prod-error@example.test');
    vi.spyOn(User, 'findById').mockRejectedValueOnce(new Error('sensitive internal db detail'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env.NODE_ENV = 'production';

    try {
      const response = await request(app)
        .get('/api/tasks')
        .set('Cookie', cookie);

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        success: false,
        message: 'Internal server error'
      });
      expect(response.body).not.toHaveProperty('stack');
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
    }
  });

  it('enforces default rate limits on login and register endpoints', async () => {
    const limitedApp = createApp();

    for (let i = 0; i < 10; i += 1) {
      const res = await request(limitedApp)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.test', password: 'wrong-password' });
      expect(res.status).toBe(401);
    }

    const blockedLogin = await request(limitedApp)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.test', password: 'wrong-password' });
    expect(blockedLogin.status).toBe(429);
    expect(blockedLogin.headers['retry-after']).toBeDefined();
    expect(blockedLogin.headers['ratelimit-limit']).toBe('10');
    expect(blockedLogin.headers['ratelimit-remaining']).toBe('0');
    expect(blockedLogin.body).toMatchObject({
      success: false,
      message: expect.stringMatching(/Too many login attempts/i),
      retryAfterSeconds: expect.any(Number)
    });

    for (let i = 0; i < 5; i += 1) {
      const res = await request(limitedApp)
        .post('/api/auth/register')
        .send({ name: 'Rate User', email: `rate-${i}@example.test`, password: 'secure-password' });
      expect(res.status).toBe(201);
    }

    const blockedRegister = await request(limitedApp)
      .post('/api/auth/register')
      .send({ name: 'Rate User', email: 'rate-blocked@example.test', password: 'secure-password' });
    expect(blockedRegister.status).toBe(429);
    expect(blockedRegister.headers['ratelimit-limit']).toBe('5');
    expect(blockedRegister.body.message).toMatch(/Too many registration attempts/i);
  });

  it('rejects requests exceeding the API rate limit without restricting normal bursts', async () => {
    const apiLimitedApp = createApp({
      rateLimits: {
        login: { windowMs: 60_000, max: 10, message: 'Too many login attempts.' },
        register: { windowMs: 60_000, max: 5, message: 'Too many registration attempts.' },
        api: { windowMs: 60_000, max: 3, message: 'Too many requests.' }
      }
    });

    for (let i = 0; i < 3; i += 1) {
      const res = await request(apiLimitedApp).get('/api/auth/me');
      expect(res.status).toBe(401);
    }

    const blocked = await request(apiLimitedApp).get('/api/auth/me');
    expect(blocked.status).toBe(429);
    expect(blocked.body.success).toBe(false);
  });

  it.each([
    'status[$ne]=completed',
    'search[$gt]=a',
    'user.role=admin'
  ])('rejects unsafe query parameters: %s', async (query) => {
    const { cookie } = await registerUser('unsafe-query@example.test');

    const response = await request(app)
      .get(`/api/tasks?${query}`)
      .set('Cookie', cookie);

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'query' })
    ]));
  });

  it('rejects overly long passwords on register and login', async () => {
    const longPassword = 'p'.repeat(129);

    const registerRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Long Pass', email: 'long-pass@example.test', password: longPassword });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'long-pass@example.test', password: longPassword });

    expect(registerRes.status).toBe(400);
    expect(loginRes.status).toBe(400);
  });

  it('rejects JWT cookies with invalid signatures or non-ObjectId payloads', async () => {
    const wrongSignature = jwt.sign({ id: '507f1f77bcf86cd799439011' }, 'different-secret', { expiresIn: '1h' });
    const badIdToken = jwt.sign({ id: 'not-an-object-id' }, process.env.JWT_SECRET, { expiresIn: '1h' });

    const resWrongSig = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `token=${wrongSignature}`);
    const resBadId = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `token=${badIdToken}`);

    expect(resWrongSig.status).toBe(401);
    expect(resWrongSig.headers['set-cookie'][0]).toContain('Expires=Thu, 01 Jan 1970');
    expect(resBadId.status).toBe(401);
    expect(resBadId.headers['set-cookie'][0]).toContain('Expires=Thu, 01 Jan 1970');
  });

  it('validates environment variables and rejects unsafe production configs without leaking secrets', () => {
    expect(validateEnv({
      NODE_ENV: 'development',
      PORT: '5000',
      JWT_SECRET: 'dev-secret-value'
    })).toBe(true);

    expect(validateEnv({
      NODE_ENV: 'production',
      PORT: '5000',
      MONGO_URI: 'mongodb+srv://example.test/taskflow',
      JWT_SECRET: 'a-very-strong-production-secret-1234567890',
      JWT_EXPIRE: '1d',
      JWT_COOKIE_EXPIRE: '1',
      CLIENT_URLS: 'https://taskflow.example.com',
      AUTH_COOKIE_SAME_SITE: 'lax',
      TRUST_PROXY: '1'
    })).toBe(true);

    const shortSecret = 'too-short-secret';
    expect(() => validateEnv({
      NODE_ENV: 'production',
      JWT_SECRET: shortSecret,
      MONGO_URI: 'invalid-uri',
      PORT: '99999',
      JWT_EXPIRE: 'forever',
      JWT_COOKIE_EXPIRE: '-2',
      TRUST_PROXY: 'maybe',
      LOGIN_RATE_LIMIT_MAX: '0'
    })).toThrow(/Invalid environment configuration/);

    try {
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: shortSecret
      });
    } catch (error) {
      expect(error.message).toContain('JWT_SECRET must be at least 32 characters in production');
      expect(error.message).toContain('MONGO_URI is required in production');
      expect(error.message).toContain('CLIENT_URLS must contain the deployed frontend origin in production');
      expect(error.message).not.toContain(shortSecret);
    }

    expect(() => validateEnv({
      NODE_ENV: 'production',
      JWT_SECRET: 'replace-with-a-random-secret-at-least-32-characters',
      MONGO_URI: 'mongodb://localhost:27017/taskflow',
      CLIENT_URLS: 'https://taskflow.example.com'
    })).toThrow(/placeholder/);
  });
});
