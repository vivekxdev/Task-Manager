const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const createRequestOriginProtection = (allowedOrigins) => (req, res, next) => {
  const origin = req.get('Origin');

  if (origin && !allowedOrigins.includes(origin)) {
    return res.status(403).json({
      success: false,
      message: 'Request origin is not allowed'
    });
  }

  if (STATE_CHANGING_METHODS.has(req.method) && !origin) {
    return res.status(403).json({
      success: false,
      message: 'Origin header is required for state-changing requests'
    });
  }

  return next();
};
