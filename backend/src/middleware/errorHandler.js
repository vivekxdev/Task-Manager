const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = Number(err.statusCode || err.status) || 500;
  let message = err.message || 'Server Error';

  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && statusCode === 400)) {
    statusCode = 400;
    message = 'Invalid JSON payload';
  } else if (err.type === 'entity.too.large' || statusCode === 413) {
    statusCode = 413;
    message = 'Request payload is too large';
  } else if (err.name === 'CastError') {
    statusCode = 404;
    message = 'Resource not found';
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'Duplicate field value entered';
  } else if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    message = Object.values(err.errors).map((val) => val.message).join(', ');
  }

  const isProduction = process.env.NODE_ENV === 'production';
  const clientMessage = statusCode >= 500 && isProduction
    ? 'Internal server error'
    : message;

  if (isProduction) {
    console.error(`[${req.method} ${req.path}] ${statusCode} ${err.name || 'Error'}`);
  } else {
    console.error(`[${req.method} ${req.path}] ${statusCode} ${err.name || 'Error'}: ${err.message}`);
  }

  return res.status(statusCode).json({
    success: false,
    message: clientMessage
  });
};

export default errorHandler;
