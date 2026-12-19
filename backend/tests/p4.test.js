import { describe, expect, it, vi } from 'vitest';
import supertest from 'supertest';
import { createApp } from '../src/app.js';
import { generateAiText, getPublicAiStatus, parseJsonSuggestion } from '../src/services/aiService.js';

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

const registerUser = async (email) => {
  const res = await client().post('/api/auth/register').send({
    name: 'AI Tester',
    email,
    password: 'secure-password'
  });
  return { cookie: res.headers['set-cookie'][0].split(';')[0] };
};

describe('P4 AI provider abstraction and insights', () => {
  it('returns status, real data-driven insights, and 503 when external AI is unconfigured', async () => {
    const { cookie } = await registerUser('ai.test@example.test');
    await client().post('/api/tasks').set('Cookie', cookie).send({
      title: 'Urgent item',
      description: 'Needs action now',
      priority: 'urgent',
      dueDate: '2024-01-10'
    });

    const statusRes = await client().get('/api/ai/status').set('Cookie', cookie);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.configured).toBe(false);

    const insightsRes = await client().get('/api/ai/productivity-insights').set('Cookie', cookie);
    expect(insightsRes.status).toBe(200);
    expect(insightsRes.body.data.totalTasks).toBe(1);
    expect(insightsRes.body.data.overdueTasks).toBe(1);
    expect(insightsRes.body.data.insights.length).toBeGreaterThan(0);

    const genRes = await client()
      .post('/api/ai/generate-description')
      .set('Cookie', cookie)
      .send({ title: 'Build API' });
    expect(genRes.status).toBe(503);
  });

  it('calls configured OpenAI/Gemini provider cleanly via abstraction without leaking keys', async () => {
    const mockOpenAiFetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'Clear description.' } }] })
    });

    const env = { AI_PROVIDER: 'openai', AI_API_KEY: 'sk-test-secret', AI_MODEL: 'gpt-4o-mini' };
    expect(getPublicAiStatus(env)).toEqual({ configured: true, provider: 'openai', model: 'gpt-4o-mini' });
    expect(JSON.stringify(getPublicAiStatus(env))).not.toContain('sk-test-secret');

    const text = await generateAiText({ systemPrompt: 'sys', userPrompt: 'usr' }, { env, fetchImpl: mockOpenAiFetch });
    expect(text).toBe('Clear description.');

    expect(parseJsonSuggestion('```json\n[{"title":"A"}]\n```', [])).toEqual([{ title: 'A' }]);
  });
});
