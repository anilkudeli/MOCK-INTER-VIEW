export function createSyncJob({ service, logger, intervalMs }) {
  let timer = null;
  return {
    async start() {
      if (timer) return;
      const resumed = await service.recover();
      if (resumed) logger.info({ resumed }, 'Recovered interrupted sync operations');
      const materialized = await service.materializeOutbox();
      if (materialized) logger.info({ materialized }, 'Materialized durable sync outbox entries');
      timer = setInterval(async () => {
        try {
          await service.materializeOutbox();
          const result = await service.runPending();
          if (result.processed) logger.info({ processed: result.processed }, 'Background sync batch completed');
        } catch (error) {
          logger.error({ err: error }, 'Background sync batch failed');
        }
      }, intervalMs);
      timer.unref?.();
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    }
  };
}
