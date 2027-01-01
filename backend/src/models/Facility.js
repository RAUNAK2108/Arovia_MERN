import mongoose from 'mongoose';

const { Schema } = mongoose;

const FACILITY_TYPES = ['PHC', 'CHC', 'DISTRICT_HOSPITAL', 'CLINIC', 'PHARMACY', 'DIAGNOSTIC_CENTER', 'OTHER'];

const facilitySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    facilityType: { type: String, enum: FACILITY_TYPES, required: true },
    code: { type: String, required: true, unique: true, trim: true },
    address: { type: String, default: null },
    district: { type: String, default: null, index: true },
    state: { type: String, default: null },
    phone: { type: String, default: null },
    website: { type: String, default: null },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

facilitySchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Facility = mongoose.model('Facility', facilitySchema);
export { FACILITY_TYPES };
