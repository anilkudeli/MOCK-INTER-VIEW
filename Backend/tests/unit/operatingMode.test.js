import { describe, expect, it, vi } from 'vitest';
import { OperatingMode } from '../../src/config/operatingMode.js';

function createManager() {
  let reachable = true;
  const database = {
    get(name) {
      if (name === 'local') return { readyState: 1 };
      return {
        readyState: 1,
        db: { admin: () => ({ ping: async () => { if (!reachable) throw new Error('unreachable'); } }) }
      };
    },
    status: () => ({ local: { status: 'connected' }, cloud: { status: 'connected' } })
  };
  const mode = new OperatingMode({
    env: { APP_MODE: 'auto', SYNC_CONNECTIVITY_TIMEOUT_MS: 25 },
    database,
    logger: { warn() {}, error() {} },
    hysteresisCount: 2
  });
  return { mode, setReachable(value) { reachable = value; } };
}

describe('runtime operating mode', () => {
  it('switches online/offline only after stable reachability and resists flapping', async () => {
    const { mode, setReachable } = createManager();
    expect(mode.mode()).toBe('offline');

    await mode.probeCloud();
    expect(mode.mode()).toBe('offline');
    await mode.probeCloud();
    expect(mode.mode()).toBe('online');

    setReachable(false);
    await mode.probeCloud();
    expect(mode.mode()).toBe('online');
    setReachable(true);
    await mode.probeCloud();
    expect(mode.mode()).toBe('online');
    setReachable(false);
    await mode.probeCloud();
    expect(mode.mode()).toBe('online');
    await mode.probeCloud();
    expect(mode.mode()).toBe('offline');
  });

  it('supports an explicit admin override and reports reachability separately', async () => {
    const { mode } = createManager();
    await mode.probeCloud();
    await mode.probeCloud();
    expect(mode.setOverride('offline').effectiveMode).toBe('offline');
    expect(mode.status().cloudReachable).toBe(true);
    expect(mode.setOverride('auto').override).toBeNull();
    expect(mode.mode()).toBe('online');
  });

  it('reconnects a disconnected cloud database before probing reachability', async () => {
    const cloud = { readyState: 0 };
    const database = {
      uris: new Map([['cloud', 'mongodb://cloud']]),
      get: (name) => name === 'cloud' ? cloud : { readyState: 1 },
      connect: vi.fn(async () => ({
        readyState: 1,
        db: { admin: () => ({ ping: async () => {} }) }
      })),
      status: () => ({ local: { status: 'connected' }, cloud: { status: 'disconnected' } })
    };
    const mode = new OperatingMode({
      env: { APP_MODE: 'auto', SYNC_CONNECTIVITY_TIMEOUT_MS: 25 },
      database,
      logger: { warn() {}, error() {} },
      hysteresisCount: 1
    });

    await mode.probeCloud();

    expect(database.connect).toHaveBeenCalledWith('cloud', 'mongodb://cloud', { maxAttempts: 0 });
    expect(mode.mode()).toBe('online');
  });
});
