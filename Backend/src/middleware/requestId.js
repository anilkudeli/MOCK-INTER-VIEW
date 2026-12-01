import crypto from 'node:crypto';

export function requestId(req, res, next) {
  const supplied = req.get('x-request-id');
  const id = supplied && supplied.length <= 128 ? supplied : crypto.randomUUID();
  req.id = id;
  res.setHeader('x-request-id', id);
  next();
}
