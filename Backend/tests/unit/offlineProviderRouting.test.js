import { describe, expect, it } from 'vitest';
import { ProviderRegistry } from '../../src/integrations/ai/providerRegistry.js';

describe('offline AI provider routing', () => {
  it('uses only the local provider in offline mode even when cloud is configured', async () => {
    const calls = [];
    const registry = new ProviderRegistry({
      env: { APP_MODE: 'auto', AI_MAX_RETRIES: 0 },
      modeManager: { mode: () => 'offline' },
      localProvider: { name: 'ollama', generate: async () => { calls.push('local'); return 'local'; } },
      cloudProvider: { name: 'cloud', generate: async () => { calls.push('cloud'); return 'cloud'; } },
      logger: { info() {} }
    });

    const result = await registry.execute('generate', {});
    expect(result.data).toBe('local');
    expect(calls).toEqual(['local']);
  });
});
