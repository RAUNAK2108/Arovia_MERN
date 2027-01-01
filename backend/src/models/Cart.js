import mongoose from 'mongoose';

const { Schema } = mongoose;

// Design note: cart items are embedded, not a separate collection. A
// cart is 1:1 with a user, bounded in size (a handful to a few dozen
// items, never "many" in the sense that would bloat a document), and
// always read/written as a whole with its parent — the textbook case
// for embedding. Deliberately does NOT snapshot medicine name/price
// here (unlike Order below) — the cart must always reflect the live
// catalog (if a price changes, the cart should show the new price
// before checkout), whereas an Order is a historical record of what
// was actually charged.
const cartItemSchema = new Schema(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'MedicineCatalog', required: true },
    quantity: { type: Number, required: true, min: 1, max: 100 },
  },
  { _id: false }
);

const cartSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: true }
);

cartSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Cart = mongoose.model('Cart', cartSchema);
