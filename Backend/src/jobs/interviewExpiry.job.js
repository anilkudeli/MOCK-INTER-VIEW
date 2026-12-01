export function createInterviewExpiryJob({ service, logger, intervalMs = 60000 }) {
  let timer;
  return {
    start() {
      if (timer) return;
      timer = setInterval(async () => {
        try {
          const expired = await service.expireStaleSessions();
          if (expired) logger.info({ expired }, 'Stale interview sessions expired');
        } catch (error) {
          logger.error({ err: error }, 'Interview expiry job failed');
        }
      }, intervalMs);
      timer.unref?.();
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = undefined;
    }
  };
}
