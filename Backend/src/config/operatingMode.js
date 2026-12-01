import { BadRequestError, ConflictError } from '../utils/appError.js';

export class OperatingMode {
  constructor({ env, database, logger, probeIntervalMs = 10000, hysteresisCount = 2 }) {
    Object.assign(this, { env, database, logger, probeIntervalMs, hysteresisCount });
    this.override = null;
    this.cloudReachable = false;
    this.successCount = 0;
    this.failureCount = 0;
    this.lastProbeAt = null;
    this.lastProbeError = null;
    this.timer = null;
    this.effectiveMode = env.APP_MODE === 'offline' ? 'offline' : env.APP_MODE === 'online' ? 'online'
      : database.get('local') ? 'offline' : database.get('cloud') ? 'online' : 'offline';
  }

  mode() {
    if (this.env.APP_MODE !== 'auto') return this.env.APP_MODE;
    return this.override || this.effectiveMode;
  }

  async probeCloud() {
    this.lastProbeAt = new Date();
    let cloud = this.database.get('cloud');
    if ((!cloud || cloud.readyState !== 1) && this.database.uris?.get('cloud')) {
      try {
        cloud = await this.database.connect('cloud', this.database.uris.get('cloud'), { maxAttempts: 0 });
      } catch (error) {
        this.recordProbe(false, error.message);
        return this.status();
      }
    }
    if (!cloud || cloud.readyState !== 1 || !cloud.db) {
      this.recordProbe(false, 'Cloud database is not connected');
      return this.status();
    }

    let timer;
    try {
      const timeout = this.env.SYNC_CONNECTIVITY_TIMEOUT_MS;
      await Promise.race([
        cloud.db.admin().ping({ maxTimeMS: timeout }),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Cloud reachability check timed out')), timeout);
          timer.unref?.();
        })
      ]);
      this.recordProbe(true, null);
    } catch (error) {
      this.recordProbe(false, error.message);
    } finally {
      clearTimeout(timer);
    }
    return this.status();
  }

  recordProbe(reachable, error) {
    this.cloudReachable = reachable;
    this.lastProbeError = error;
    if (reachable) {
      this.successCount += 1;
      this.failureCount = 0;
      if (this.successCount >= this.hysteresisCount) this.effectiveMode = 'online';
    } else {
      this.failureCount += 1;
      this.successCount = 0;
      if (this.failureCount >= this.hysteresisCount) this.effectiveMode = 'offline';
    }
    if (this.override && ((this.override === 'online' && !reachable) || (this.override === 'offline' && reachable))) {
      this.logger.warn({ override: this.override, reachable }, 'Configured operating-mode override differs from measured reachability');
    }
  }

  setOverride(mode) {
    if (this.env.APP_MODE !== 'auto') throw new ConflictError('Runtime override is available only when APP_MODE=auto');
    if (!['online', 'offline', 'auto'].includes(mode)) throw new BadRequestError('Mode must be online, offline, or auto');
    if (mode === 'online' && (!this.database.get('cloud') || !this.cloudReachable)) throw new ConflictError('Cloud database is not currently reachable');
    if (mode === 'offline' && this.database.get('local')?.readyState !== 1) throw new ConflictError('Local database is not connected');
    this.override = mode === 'auto' ? null : mode;
    return this.status();
  }

  status() {
    return {
      configuredMode: this.env.APP_MODE,
      effectiveMode: this.mode(),
      override: this.override,
      cloudReachable: this.cloudReachable,
      lastProbeAt: this.lastProbeAt,
      lastProbeError: this.lastProbeError,
      hysteresis: { successes: this.successCount, failures: this.failureCount, threshold: this.hysteresisCount },
      storage: this.database.status()
    };
  }

  start() {
    if (this.env.APP_MODE !== 'auto' || this.timer) return;
    this.timer = setInterval(() => {
      this.probeCloud().catch((error) => this.logger.error({ err: error }, 'Cloud reachability monitor failed'));
    }, this.probeIntervalMs);
    this.timer.unref?.();
    this.probeCloud().catch((error) => this.logger.error({ err: error }, 'Initial cloud reachability check failed'));
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
