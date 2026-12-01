function notFound(req, res) {
  res.status(404).json({
    success: false,
    code: 'NOT_FOUND',
    message: 'The requested resource was not found.',
  });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const status = error.status || 500;
  res.status(status).json({
    success: false,
    code: error.code || 'INTERNAL_ERROR',
    message: status === 500 ? 'An unexpected server error occurred.' : error.message,
  });
}

module.exports = { notFound, errorHandler };
