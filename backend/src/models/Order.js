import mongoose from 'mongoose';

const { Schema } = mongoose;

export const ORDER_STATUSES = ['PAYMENT_PENDING', 'PLACED', 'PACKED', 'DISPATCHED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];
export const FULFILLMENT_MODES = ['DELIVERY', 'PICKUP'];

// Design note: order items are embedded, and DO snapshot medicine
// name/price at time of purchase (unlike CartItem) — an order is a
// historical financial record. If the catalog price changes tomorrow,
// this order must still show what was actually charged today.
const orderItemSchema = new Schema(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'MedicineCatalog', required: true },
    medicineName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    mode: { type: String, enum: FULFILLMENT_MODES, required: true },
    deliveryAddress: { type: String, default: null },
    pharmacyId: { type: Schema.Types.ObjectId, ref: 'Pharmacy', default: null },
    status: { type: String, enum: ORDER_STATUSES, required: true, default: 'PAYMENT_PENDING', index: true },
    totalAmount: { type: Number, required: true, min: 0 },
    items: { type: [orderItemSchema], default: [] },
  },
  { timestamps: true }
);

orderSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Order = mongoose.model('Order', orderSchema);
