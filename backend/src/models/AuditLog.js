import mongoose from 'mongoose';

const { Schema } = mongoose;

// Design note: deliberately NOT a TTL collection, unlike RefreshToken.
// Audit trail entries are a compliance/security record — they should be
// pruned by an explicit, reviewed retention policy later, never silently
// auto-deleted by a database-level timer.
const auditLogSchema = new Schema(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true, index: true },
    resourceId: { type: String, default: null },
    facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', default: null, index: true },
    metadata: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
