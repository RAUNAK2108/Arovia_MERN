import mongoose from 'mongoose';

const { Schema } = mongoose;

export const HOME_VISIT_STATUSES = ['PLANNED', 'COMPLETED', 'MISSED', 'CANCELLED'];

const homeVisitSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
    chwUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reason: { type: String, required: true },
    scheduledFor: { type: Date, required: true, index: true },
    status: { type: String, enum: HOME_VISIT_STATUSES, default: 'PLANNED', index: true },
    notes: { type: String, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

homeVisitSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const HomeVisit = mongoose.model('HomeVisit', homeVisitSchema);
