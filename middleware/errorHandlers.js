function notFoundHandler(req, res) {
  res.status(404).send('404 - Not Found');
}

function errorHandler(err, req, res, next) {
  console.error(err.stack);

  const isProduction = Boolean(Number(process.env.IS_PRODUCTION));
  const statusCode = err.status || 500;
  const message = !isProduction && err.message ? err.message : 'Internal Server Error';

  res.status(statusCode).send(`${statusCode} - ${message}`);
}

module.exports = { notFoundHandler, errorHandler };
