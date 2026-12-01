function sanitizeValue(value) {
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [key, child] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) continue;
      clean[key] = sanitizeValue(child);
    }
    return clean;
  }
  return value;
}

export function sanitizeMongoPayload(req, res, next) {
  if (req.body && typeof req.body === 'object') req.body = sanitizeValue(req.body);
  if (req.params && typeof req.params === 'object') Object.assign(req.params, sanitizeValue(req.params));
  if (req.query && typeof req.query === 'object') {
    const cleanQuery = sanitizeValue(req.query);
    try { for (const key of Object.keys(req.query)) delete req.query[key]; Object.assign(req.query, cleanQuery); }
    catch { req._sanitizedQuery = cleanQuery; }
  }
  next();
}
