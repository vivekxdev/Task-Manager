export const getAllowedOrigins = (env = process.env) => {
  const configuredOrigins = env.CLIENT_URLS || env.CLIENT_URL;
  const originValues = configuredOrigins
    ? configuredOrigins.split(',')
    : env.NODE_ENV === 'production'
      ? []
      : ['http://localhost:5173'];

  if (originValues.length === 0) {
    throw new Error('CLIENT_URLS must contain the deployed frontend origin in production');
  }

  return [...new Set(originValues.map((value) => {
    const url = new URL(value.trim());
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    ) {
      throw new Error(`Invalid frontend origin: ${value}`);
    }

    return url.origin;
  }))];
};

export const getAuthCookieOptions = (env = process.env) => {
  const isProduction = env.NODE_ENV === 'production';
  const defaultSameSite = isProduction ? 'none' : 'lax';
  const sameSite = (env.AUTH_COOKIE_SAME_SITE || defaultSameSite).toLowerCase();

  if (!['lax', 'strict', 'none'].includes(sameSite)) {
    throw new Error('AUTH_COOKIE_SAME_SITE must be lax, strict, or none');
  }
  if (sameSite === 'none' && !isProduction) {
    throw new Error('SameSite=None cookies require production HTTPS');
  }

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite,
    path: '/'
  };
};
