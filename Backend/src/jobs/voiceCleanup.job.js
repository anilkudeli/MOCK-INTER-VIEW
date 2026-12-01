export function createVoiceCleanupJob({ service, logger, intervalMs = 3600000 }) {
  let timer = null;
  return {
    start() { if (timer) return; timer = setInterval(async () => { try { const result = await service.cleanupExpired(); logger.info({ deleted: result.deleted, cutoff: result.cutoff }, 'Voice audio cleanup completed'); } catch (error) { logger.error({ err: error }, 'Voice audio cleanup failed'); } }, intervalMs); timer.unref?.(); },
    stop() { if (timer) clearInterval(timer); timer = null; },
    runOnce() { return service.cleanupExpired(); }
  };
}
