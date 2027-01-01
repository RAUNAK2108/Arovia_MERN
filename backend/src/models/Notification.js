import mongoose from 'mongoose';

const { Schema } = mongoose;

export const NOTIFICATION_CHANNELS = ['IN_APP', 'SMS', 'EMAIL', 'WHATSAPP', 'PUSH'];
export const NOTIFICATION_STATUSES = ['PENDING', 'SENT', 'FAILED', 'READ'];

const notificationSchema = new Schema(
  {
    recipientUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', default: null },
    facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', default: null },
    channel: { type: String, enum: NOTIFICATION_CHANNELS, default: 'IN_APP' },
    notificationType: { type: String, default: 'GENERAL' },
    status: { type: String, enum: NOTIFICATION_STATUSES, default: 'SENT', index: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    provider: { type: String, default: 'in_app' },
  },
  { timestamps: true }
);

notificationSchema.index({ recipientUserId: 1, createdAt: -1 });

notificationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Notification = mongoose.model('Notification', notificationSchema);
