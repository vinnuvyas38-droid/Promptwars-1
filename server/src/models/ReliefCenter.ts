import mongoose, { Schema, Document } from 'mongoose';

export type ReliefCenterType = 'shelter' | 'hospital' | 'community-hall';
export type PriorityLevel = 'critical' | 'high' | 'medium' | 'low';

export interface ICenterNeed {
  item: string;
  quantityNeeded: number;
  quantityReceived: number;
  priority: PriorityLevel;
  deadline: Date;
}

export interface IReliefCenter extends Document {
  name: string;
  type: ReliefCenterType;
  location: {
    type: 'Point';
    coordinates: [number, number];
  };
  district: string;
  population: number;
  capacity: number;
  contactPerson: string;
  needs: ICenterNeed[];
  createdAt: Date;
  updatedAt: Date;
}

const CenterNeedSchema = new Schema<ICenterNeed>(
  {
    item: { type: String, required: true, trim: true },
    quantityNeeded: { type: Number, required: true, min: 1 },
    quantityReceived: { type: Number, default: 0, min: 0 },
    priority: {
      type: String,
      enum: ['critical', 'high', 'medium', 'low'],
      default: 'medium',
    },
    deadline: { type: Date, required: true },
  },
  { _id: false }
);

const ReliefCenterSchema = new Schema<IReliefCenter>(
  {
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['shelter', 'hospital', 'community-hall'],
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
      },
    },
    district: { type: String, required: true, trim: true },
    population: { type: Number, required: true, min: 0 },
    capacity: { type: Number, required: true, min: 1 },
    contactPerson: { type: String, required: true, trim: true },
    needs: { type: [CenterNeedSchema], default: [] },
  },
  { timestamps: true }
);

ReliefCenterSchema.index({ location: '2dsphere' });
ReliefCenterSchema.index({ district: 1, type: 1 });
ReliefCenterSchema.index({ population: -1 });

export const ReliefCenter = mongoose.model<IReliefCenter>('ReliefCenter', ReliefCenterSchema);

