export const getAiConfig = (env = process.env) => {
  const provider = (env.AI_PROVIDER || '').trim().toLowerCase();
  const apiKey = (env.AI_API_KEY || '').trim();
  const model = (env.AI_MODEL || '').trim() || (provider === 'gemini' ? 'gemini-2.0-flash' : 'gpt-4o-mini');
  const baseUrl = (env.AI_BASE_URL || '').trim();
  const supported = ['openai', 'gemini'].includes(provider);
  return {
    provider: supported ? provider : null,
    model,
    baseUrl,
    apiKey,
    configured: Boolean(supported && apiKey)
  };
};

export const getPublicAiStatus = (env = process.env) => {
  const cfg = getAiConfig(env);
  return {
    configured: cfg.configured,
    provider: cfg.provider,
    model: cfg.configured ? cfg.model : null
  };
};

const normalizeBaseUrl = (value, fallback) => (value || fallback).replace(/\/+$/, '');

const toProviderError = (status, message) => {
  const err = new Error(message);
  if (status === 429) err.statusCode = 429;
  else if (status >= 400 && status < 600) err.statusCode = 502;
  else err.statusCode = 502;
  return err;
};

const callOpenAi = async ({ apiKey, model, baseUrl, systemPrompt, userPrompt }, fetchImpl = fetch) => {
  const endpoint = `${normalizeBaseUrl(baseUrl, 'https://api.openai.com/v1')}/chat/completions`;
  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.4
      }),
      signal: AbortSignal.timeout(20_000)
    });
  } catch (error) {
    const err = new Error(error?.name === 'TimeoutError' ? 'AI provider request timed out' : 'Unable to reach AI provider');
    err.statusCode = error?.name === 'TimeoutError' ? 504 : 502;
    throw err;
  }

  if (!response.ok) {
    throw toProviderError(response.status, `AI provider request failed with status ${response.status}`);
  }
  const data = await response.json();
  return data?.choices?.[0]?.message?.content?.trim() || '';
};

const callGemini = async ({ apiKey, model, baseUrl, systemPrompt, userPrompt }, fetchImpl = fetch) => {
  const root = normalizeBaseUrl(baseUrl, 'https://generativelanguage.googleapis.com/v1beta');
  const endpoint = `${root}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }
        ]
      }),
      signal: AbortSignal.timeout(20_000)
    });
  } catch (error) {
    const err = new Error(error?.name === 'TimeoutError' ? 'AI provider request timed out' : 'Unable to reach AI provider');
    err.statusCode = error?.name === 'TimeoutError' ? 504 : 502;
    throw err;
  }

  if (!response.ok) {
    throw toProviderError(response.status, `AI provider request failed with status ${response.status}`);
  }
  const data = await response.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
};

export const generateAiText = async ({ systemPrompt, userPrompt }, { env = process.env, fetchImpl = fetch } = {}) => {
  const cfg = getAiConfig(env);
  if (!cfg.configured) {
    const err = new Error('AI assistant is not configured. Set AI_PROVIDER (openai or gemini) and AI_API_KEY on the backend.');
    err.statusCode = 503;
    throw err;
  }

  if (cfg.provider === 'gemini') {
    return callGemini({ ...cfg, systemPrompt, userPrompt }, fetchImpl);
  }
  return callOpenAi({ ...cfg, systemPrompt, userPrompt }, fetchImpl);
};

export const parseJsonSuggestion = (text, fallback) => {
  try {
    const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    return JSON.parse(cleaned);
  } catch {
    return fallback;
  }
};
