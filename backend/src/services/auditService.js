import { AuditLog } from '../models/AuditLog.js';

export async function recordAudit({ actorUserId = null, action, resourceType, resourceId = null, facilityId = null, metadata = null }) {
  // Audit logging must never block or fail the request it's recording —
  // same principle as the original Python AuditLogRepository. A failure
  // here is logged, not thrown.
  try {
    await AuditLog.create({ actorUserId, action, resourceType, resourceId, facilityId, metadata });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Audit log write failed:', err.message);
  }
}
