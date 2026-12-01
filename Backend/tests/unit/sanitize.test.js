import { describe, it, expect } from 'vitest';
import { sanitizeMongoPayload } from '../../src/middleware/sanitize.js';

describe('MongoDB payload sanitization', () => {
  it('removes operator keys and dot keys', () => {
    const req = { body: { password: 'ok', nested: { '$ne': 'x', 'profile.admin': true } }, params: {}, query: {} };
    sanitizeMongoPayload(req, {}, () => {});
    expect(req.body.nested).toEqual({});
  });
});
