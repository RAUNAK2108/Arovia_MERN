import mongoose from 'mongoose';

const { Schema } = mongoose;

export const REFERRAL_URGENCIES = ['ROUTINE', 'URGENT', 'EMERGENCY'];
export const REFERRAL_STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED', 'COMPLETED', 'CANCELLED'];

const referralSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    referringFacilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
    referredToFacilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
    referredByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    consultationId: { type: Schema.Types.ObjectId, default: null },
    reason: { type: String, required: true, maxlength: 1000 },
    urgency: { type: String, enum: REFERRAL_URGENCIES, default: 'ROUTINE' },
    status: { type: String, enum: REFERRAL_STATUSES, default: 'PENDING', index: true },
    acceptedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    responseNotes: { type: String, default: null, maxlength: 1000 },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

referralSchema.index({ referredToFacilityId: 1, status: 1 });

referralSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Referral = mongoose.model('Referral', referralSchema);
