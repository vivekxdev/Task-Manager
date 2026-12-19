const DEFAULT_WINDOW_MS = 15 * 60 * 1000;

export const parsePositiveIntegerEnv = (value, fallback, name) => {
  if (value === undefined || value === '') {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
};

export const createRateLimiter = ({
  windowMs = DEFAULT_WINDOW_MS,
  max = 100,
  message = 'Too many requests. Please try again later.',
  keyGenerator = (req) => req.ip || req.socket?.remoteAddress || 'unknown'
} = {}) => {
  const buckets = new Map();

  const cleanup = () => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }
  };

  const cleanupTimer = setInterval(cleanup, Math.min(windowMs, 5 * 60 * 1000));
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return (req, res, next) => {
    const now = Date.now();
    const key = String(keyGenerator(req));
    let entry = buckets.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        message,
        retryAfterSeconds
      });
    }

    return next();
  };
};

export const getDefaultRateLimitConfig = (env = process.env) => ({
  login: {
    windowMs: DEFAULT_WINDOW_MS,
    max: parsePositiveIntegerEnv(env.LOGIN_RATE_LIMIT_MAX, 10, 'LOGIN_RATE_LIMIT_MAX'),
    message: 'Too many login attempts. Please wait a few minutes and try again.'
  },
  register: {
    windowMs: DEFAULT_WINDOW_MS,
    max: parsePositiveIntegerEnv(env.REGISTER_RATE_LIMIT_MAX, 5, 'REGISTER_RATE_LIMIT_MAX'),
    message: 'Too many registration attempts. Please wait a few minutes and try again.'
  },
  forgotPassword: {
    windowMs: DEFAULT_WINDOW_MS,
    max: parsePositiveIntegerEnv(env.FORGOT_PASSWORD_RATE_LIMIT_MAX, 5, 'FORGOT_PASSWORD_RATE_LIMIT_MAX'),
    message: 'Too many password reset requests. Please wait a few minutes and try again.'
  },
  resetPassword: {
    windowMs: DEFAULT_WINDOW_MS,
    max: parsePositiveIntegerEnv(env.RESET_PASSWORD_RATE_LIMIT_MAX, 10, 'RESET_PASSWORD_RATE_LIMIT_MAX'),
    message: 'Too many password reset attempts. Please wait a few minutes and try again.'
  },
  api: {
    windowMs: DEFAULT_WINDOW_MS,
    max: parsePositiveIntegerEnv(env.API_RATE_LIMIT_MAX, 300, 'API_RATE_LIMIT_MAX'),
    message: 'Too many requests. Please slow down and try again shortly.'
  }
});
