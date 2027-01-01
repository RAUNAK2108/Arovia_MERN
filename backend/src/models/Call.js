import mongoose from 'mongoose';

const { Schema } = mongoose;

export const CALL_STATUSES = ['INITIATED', 'RINGING', 'ONGOING', 'COMPLETED', 'MISSED', 'FAILED'];

// The record does not carry live audio/video. When VOICE_PROVIDER=twilio,
// the service can place a one-way spoken notification call and stores the
// provider SID; interactive teleconsultation still needs a real media stack.
const callSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', default: null, index: true },
    callerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    calleeUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: CALL_STATUSES, default: 'INITIATED', index: true },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null },
    provider: { type: String, default: 'in_app' },
    providerCallId: { type: String, default: null },
    providerStatus: { type: String, default: null },
    providerError: { type: String, default: null },
  },
  { timestamps: true }
);

callSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Call = mongoose.model('Call', callSchema);
