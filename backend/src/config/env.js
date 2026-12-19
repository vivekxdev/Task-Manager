import { getAllowedOrigins, getAuthCookieOptions } from './security.js';
import { parsePositiveIntegerEnv } from '../middleware/rateLimit.js';

const ALLOWED_NODE_ENVS = new Set(['development', 'test', 'production']);
const JWT_EXPIRE_PATTERN = /^(\d+|\d+(ms|s|m|h|d|w|y))$/i;
const PLACEHOLDER_SECRETS = new Set([
  'replace-with-a-random-secret-at-least-32-characters',
  'your-secret-key',
  'secret',
  'changeme'
]);
const MONGO_URI_PATTERN = /^mongodb(\+srv)?:\/\//i;

export const parseTrustProxy = (value, nodeEnv) => {
  if (value === undefined || value === '') {
    return nodeEnv === 'production' ? 1 : false;
  }
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  const hops = Number(normalized);
  if (Number.isSafeInteger(hops) && hops >= 0) return hops;
  throw new Error('TRUST_PROXY must be true, false, or a non-negative integer');
};

export const validateEnv = (env = process.env) => {
  const errors = [];
  const nodeEnv = env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';

  if (!ALLOWED_NODE_ENVS.has(nodeEnv)) {
    errors.push('NODE_ENV must be development, test, or production');
  }

  if (env.PORT !== undefined && env.PORT !== '') {
    const port = Number(env.PORT);
    if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
      errors.push('PORT must be an integer between 1 and 65535');
    }
  }

  if (typeof env.JWT_SECRET !== 'string' || !env.JWT_SECRET.trim()) {
    errors.push('JWT_SECRET is required');
  } else if (isProduction) {
    const trimmedSecret = env.JWT_SECRET.trim();
    if (trimmedSecret.length < 32) {
      errors.push('JWT_SECRET must be at least 32 characters in production');
    }
    if (PLACEHOLDER_SECRETS.has(trimmedSecret.toLowerCase())) {
      errors.push('JWT_SECRET must not use a placeholder value in production');
    }
  }

  if (env.JWT_EXPIRE !== undefined && env.JWT_EXPIRE !== '') {
    if (!JWT_EXPIRE_PATTERN.test(String(env.JWT_EXPIRE).trim())) {
      errors.push('JWT_EXPIRE must be a valid duration (for example: 15m, 1h, 1d, 30d)');
    }
  }

  if (env.JWT_COOKIE_EXPIRE !== undefined && env.JWT_COOKIE_EXPIRE !== '') {
    const days = Number(env.JWT_COOKIE_EXPIRE);
    if (!Number.isFinite(days) || days <= 0) {
      errors.push('JWT_COOKIE_EXPIRE must be a positive number of days');
    }
  }

  if (isProduction && (typeof env.MONGO_URI !== 'string' || !env.MONGO_URI.trim())) {
    errors.push('MONGO_URI is required in production');
  } else if (env.MONGO_URI !== undefined && env.MONGO_URI !== '' && !MONGO_URI_PATTERN.test(env.MONGO_URI.trim())) {
    errors.push('MONGO_URI must start with mongodb:// or mongodb+srv://');
  }

  try {
    getAllowedOrigins({ ...env, NODE_ENV: nodeEnv });
  } catch (error) {
    errors.push(error.message);
  }

  try {
    getAuthCookieOptions({ ...env, NODE_ENV: nodeEnv });
  } catch (error) {
    errors.push(error.message);
  }

  try {
    parseTrustProxy(env.TRUST_PROXY, nodeEnv);
  } catch (error) {
    errors.push(error.message);
  }

  for (const name of [
    'LOGIN_RATE_LIMIT_MAX',
    'REGISTER_RATE_LIMIT_MAX',
    'FORGOT_PASSWORD_RATE_LIMIT_MAX',
    'RESET_PASSWORD_RATE_LIMIT_MAX',
    'API_RATE_LIMIT_MAX'
  ]) {
    try {
      parsePositiveIntegerEnv(env[name], 1, name);
    } catch (error) {
      errors.push(error.message);
    }
  }

  if (env.PASSWORD_RESET_TOKEN_MINUTES !== undefined && env.PASSWORD_RESET_TOKEN_MINUTES !== '') {
    const minutes = Number(env.PASSWORD_RESET_TOKEN_MINUTES);
    if (!Number.isFinite(minutes) || minutes < 5 || minutes > 60) {
      errors.push('PASSWORD_RESET_TOKEN_MINUTES must be between 5 and 60');
    }
  }

  if (env.EMAIL_PROVIDER !== undefined && env.EMAIL_PROVIDER !== '') {
    const provider = String(env.EMAIL_PROVIDER).trim().toLowerCase();
    if (!['resend', 'sendgrid'].includes(provider)) {
      errors.push('EMAIL_PROVIDER must be resend or sendgrid');
    }
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration:\n- ${errors.join('\n- ')}`);
  }

  return true;
};
