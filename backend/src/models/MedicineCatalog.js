import mongoose from 'mongoose';

const { Schema } = mongoose;

const medicineCatalogSchema = new Schema(
  {
    name: { type: String, required: true, index: true },
    genericName: { type: String, default: null, index: true },
    form: { type: String, default: null }, // tablet, syrup, injection, etc.
    strength: { type: String, default: null },
    manufacturer: { type: String, default: null },
    description: { type: String, default: null },
    price: { type: Number, required: true, min: 0 },
    prescriptionRequired: { type: Boolean, default: false, index: true },
    stockQuantity: { type: Number, required: true, default: 0, min: 0 },
    pharmacyId: { type: Schema.Types.ObjectId, ref: 'Pharmacy', default: null, index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

medicineCatalogSchema.index({ name: 'text', genericName: 'text' });

medicineCatalogSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const MedicineCatalog = mongoose.model('MedicineCatalog', medicineCatalogSchema);
