import mongoose from 'mongoose';

const { Schema } = mongoose;

const pharmacySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, default: null },
    district: { type: String, default: null, index: true },
    state: { type: String, default: null },
    phone: { type: String, default: null },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

pharmacySchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Pharmacy = mongoose.model('Pharmacy', pharmacySchema);
