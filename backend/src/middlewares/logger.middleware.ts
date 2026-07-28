import pinoHttp from 'pino-http';

export const httpLogger = pinoHttp({
  customLogLevel(_req, res, err) {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  customSuccessMessage(req, res) {
    return `${req.method} ${req.url} ${res.statusCode}`;
  },
  redact: ['req.headers.authorization', 'req.body.password'],
});
