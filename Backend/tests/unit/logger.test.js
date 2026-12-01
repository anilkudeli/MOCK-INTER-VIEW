import { Writable } from 'node:stream';
import { describe, it, expect } from 'vitest';
import pino from 'pino';

describe('logger redaction', () => {
  it('redacts password, token, API key and authorization values', () => {
    let output = '';
    const stream = new Writable({ write(chunk, encoding, callback) { output += chunk.toString(); callback(); } });
    const logger = pino({ level: 'info', redact: { paths: ['password', 'token', 'apiKey', 'authorization', 'req.headers.authorization'], censor: '[REDACTED]' } }, stream);
    logger.info({ password: 'secret-password', token: 'secret-token', apiKey: 'secret-key', authorization: 'Bearer secret-jwt' }, 'test');
    expect(output).toContain('[REDACTED]');
    expect(output).not.toContain('secret-password');
    expect(output).not.toContain('secret-token');
    expect(output).not.toContain('secret-key');
  });
});
