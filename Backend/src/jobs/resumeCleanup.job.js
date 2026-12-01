export function createResumeCleanupJob({ service, logger, intervalMs = 3600000 }) {
  let timer = null;
  return {
    start() {
      timer = setInterval(async () => {
        try { const result = await service.cleanupOrphans(); logger.info({ removed: result.removed }, 'Resume orphan cleanup completed'); }
        catch (error) { logger.error({ err: error }, 'Resume orphan cleanup failed'); }
      }, intervalMs);
      timer.unref?.();
    },
    stop() { if (timer) clearInterval(timer); }
  };
}
