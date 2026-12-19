import { getAuthCookieOptions } from '../config/security.js';

export const createSecurityHeaders = () => (req, res, next) => {
  const isProduction = process.env.NODE_ENV === 'production';
  let corpPolicy = 'same-site';

  try {
    if (getAuthCookieOptions().sameSite === 'none') {
      corpPolicy = 'cross-origin';
    }
  } catch {
    corpPolicy = 'same-site';
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cross-Origin-Resource-Policy', corpPolicy);

  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }

  return next();
};
