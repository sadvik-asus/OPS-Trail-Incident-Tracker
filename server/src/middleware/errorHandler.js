export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      code: 404,
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    },
  });
}

export function errorHandler(err, req, res, next) {
  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Internal server error';

  if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors)
      .map((fieldError) => fieldError.message)
      .join(', ');
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid resource id';
  } else if (err.code === 11000) {
    status = 409;
    message = 'Duplicate resource';
  }

  res.status(status).json({
    success: false,
    error: {
      code: status,
      message,
    },
  });
}
