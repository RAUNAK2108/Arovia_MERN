import mongoose from 'mongoose';

const { Schema } = mongoose;

export const FOLLOWUP_STATUSES = ['SCHEDULED', 'REMINDED', 'COMPLETED', 'MISSED', 'CANCELLED'];

const followUpSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reason: { type: String, required: true },
    dueDate: { type: Date, required: true, index: true },
    status: { type: String, enum: FOLLOWUP_STATUSES, default: 'SCHEDULED', index: true },
  },
  { timestamps: true }
);

followUpSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const FollowUp = mongoose.model('FollowUp', followUpSchema);
