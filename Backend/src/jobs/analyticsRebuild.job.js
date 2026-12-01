export function createAnalyticsRebuildJob({ analyticsService, logger, repository, intervalMs = 3600000 }) {
  let timer = null;
  return {
    start() {
      if (timer) return;
      timer = setInterval(async () => {
        try {
          const records = await repository.listAllUserAnalytics();
          for (const record of records) await analyticsService.rebuild(record.userId);
          logger.info({ rebuiltUsers: records.length }, 'Analytics consistency rebuild completed');
        } catch (error) { logger.error({ err: error }, 'Analytics consistency rebuild failed'); }
      }, intervalMs);
      timer.unref?.();
    },
    stop() { if (timer) clearInterval(timer); timer = null; },
    async runOnce() {
      const records = await repository.listAllUserAnalytics();
      for (const record of records) await analyticsService.rebuild(record.userId);
      return { rebuiltUsers: records.length };
    }
  };
}
