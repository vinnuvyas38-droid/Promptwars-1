import mongoose, { Schema, Document } from 'mongoose';

export type SupplierType = 'warehouse' | 'pharmacy' | 'grocery' | 'water' | 'fuel';
export type InventoryCategory = 'food' | 'water' | 'medicine' | 'shelter' | 'fuel' | 'hygiene';

export interface IInventoryItem {
  item: string;
  category: InventoryCategory;
  quantity: number;
  unit: string;
  expiryDate?: Date;
  minThreshold: number;
}

export interface ISupplier extends Document {
  name: string;
  type: SupplierType;
  location: {
    type: 'Point';
    coordinates: [number, number]; // [lng, lat]
  };
  address: string;
  district: string;
  operatingHours: string;
  inventory: IInventoryItem[];
  contact: {
    phone: string;
    email: string;
  };
  reliabilityScore: number;
  avgResponseMins: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const InventoryItemSchema = new Schema<IInventoryItem>(
  {
    item: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['food', 'water', 'medicine', 'shelter', 'fuel', 'hygiene'],
      required: true,
    },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, required: true, trim: true },
    expiryDate: { type: Date },
    minThreshold: { type: Number, default: 20, min: 0 },
  },
  { _id: false }
);

const SupplierSchema = new Schema<ISupplier>(
  {
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['warehouse', 'pharmacy', 'grocery', 'water', 'fuel'],
      required: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: (coords: number[]) =>
            Array.isArray(coords) && coords.length === 2 && coords[0] >= -180 && coords[0] <= 180 && coords[1] >= -90 && coords[1] <= 90,
          message: 'Location coordinates must be [longitude, latitude]',
        },
      },
    },
    address: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    operatingHours: { type: String, default: '24x7 Emergency Operations' },
    inventory: { type: [InventoryItemSchema], default: [] },
    contact: {
      phone: { type: String, required: true },
      email: { type: String, required: true },
    },
    reliabilityScore: { type: Number, default: 90, min: 0, max: 100 },
    avgResponseMins: { type: Number, default: 20, min: 1 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

SupplierSchema.index({ location: '2dsphere' });
SupplierSchema.index({ district: 1, type: 1, isActive: 1 });
SupplierSchema.index({ isActive: 1, reliabilityScore: -1 });

export const Supplier = mongoose.model<ISupplier>('Supplier', SupplierSchema);

