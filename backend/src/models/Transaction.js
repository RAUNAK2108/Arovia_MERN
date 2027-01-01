import mongoose from 'mongoose';

const { Schema } = mongoose;

export const TRANSACTION_STATUSES = ['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'];

const transactionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', default: null, index: true },
    gateway: { type: String, required: true },
    gatewayReference: { type: String, default: null, index: true },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, default: null },
    status: { type: String, enum: TRANSACTION_STATUSES, required: true, default: 'PENDING', index: true },
  },
  { timestamps: true }
);

transactionSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Transaction = mongoose.model('Transaction', transactionSchema);
