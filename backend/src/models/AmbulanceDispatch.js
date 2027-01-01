import mongoose from 'mongoose';

const { Schema } = mongoose;
export const AMBULANCE_DISPATCH_STATUSES = ['REQUESTED', 'ACKNOWLEDGED', 'EN_ROUTE', 'ARRIVED', 'COMPLETED', 'CANCELLED'];
export const AMBULANCE_PRIORITIES = ['ROUTINE', 'URGENT', 'EMERGENCY'];

const ambulanceDispatchSchema = new Schema({
  patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  requestedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
  assignedWorkerUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  status: { type: String, enum: AMBULANCE_DISPATCH_STATUSES, default: 'REQUESTED', index: true },
  priority: { type: String, enum: AMBULANCE_PRIORITIES, default: 'URGENT' },
  reason: { type: String, required: true, maxlength: 1000 },
  pickupAddress: { type: String, required: true, maxlength: 500 },
  callbackPhone: { type: String, default: null, maxlength: 32 },
  externalProvider: { type: String, default: 'not_connected' },
  externalReference: { type: String, default: null },
  isDemo: { type: Boolean, default: false },
  acknowledgedAt: { type: Date, default: null },
  enRouteAt: { type: Date, default: null },
  arrivedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

ambulanceDispatchSchema.index({ facilityId: 1, status: 1, createdAt: -1 });
ambulanceDispatchSchema.set('toJSON', { transform: (_doc, ret) => { ret.id = ret._id.toString(); delete ret._id; delete ret.__v; return ret; } });
export const AmbulanceDispatch = mongoose.model('AmbulanceDispatch', ambulanceDispatchSchema);
