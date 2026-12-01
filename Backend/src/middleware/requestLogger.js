import pinoHttp from 'pino-http';

export function requestLogger(logger) {
  return pinoHttp({
    logger,
    genReqId: (req) => req.id,
    serializers: {
      req(req) { return { id: req.id, method: req.method, url: req.url, remoteAddress: req.remoteAddress }; },
      res(res) { return { statusCode: res.statusCode }; }
    }
  });
}
