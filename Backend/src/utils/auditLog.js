export function createAuditEntry({ actorId = null, action, resource, outcome = 'success', ip = null, userAgent = null, metadata = {} }) {
  return Object.freeze({
    actorId,
    action,
    resource,
    outcome,
    ip,
    userAgent,
    metadata,
    timestamp: new Date().toISOString()
  });
}

export function auditLogger(logger) {
  return (entry) => logger.info({ audit: entry }, 'Audit event');
}
