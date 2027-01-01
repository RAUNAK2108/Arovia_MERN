import mongoose from 'mongoose';

const { Schema } = mongoose;

export const DIAGNOSTIC_STATUSES = ['ORDERED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

const diagnosticOrderSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
    orderedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    consultationId: { type: Schema.Types.ObjectId, default: null },
    testName: { type: String, required: true },
    notes: { type: String, default: null, maxlength: 500 },
    status: { type: String, enum: DIAGNOSTIC_STATUSES, default: 'ORDERED', index: true },
    resultData: { type: Schema.Types.Mixed, default: null },
    resultSummary: { type: String, default: null, maxlength: 1000 },
    resultEnteredByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

diagnosticOrderSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const DiagnosticOrder = mongoose.model('DiagnosticOrder', diagnosticOrderSchema);
