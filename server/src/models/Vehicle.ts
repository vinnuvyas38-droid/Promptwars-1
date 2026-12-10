import mongoose, { Schema, Document, Types } from 'mongoose';

export type VehicleType = 'truck' | 'van' | 'boat' | 'bike' | 'drone';
export type VehicleStatus = 'idle' | 'assigned' | 'enroute' | 'delivered' | 'blocked';

export interface IVehicle extends Document {
  vehicleId: string;
  type: VehicleType;
  capacityKg: number;
  fuelLevel: number;
  driverName: string;
  driverPhone: string;
  currentLocation: {
    type: 'Point';
    coordinates: [number, number];
  };
  speedKmh: number;
  heading: number;
  status: VehicleStatus;
  assignedOrderId: Types.ObjectId | null;
  lastUpdated: Date;
  canCrossFlood: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const VehicleSchema = new Schema<IVehicle>(
  {
    vehicleId: { type: String, required: true, unique: true, trim: true },
    type: {
      type: String,
      enum: ['truck', 'van', 'boat', 'bike', 'drone'],
      required: true,
    },
    capacityKg: { type: Number, required: true, min: 1 },
    fuelLevel: { type: Number, default: 100, min: 0, max: 100 },
    driverName: { type: String, required: true, trim: true },
    driverPhone: { type: String, required: true, trim: true },
    currentLocation: {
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
    speedKmh: { type: Number, default: 0, min: 0 },
    heading: { type: Number, default: 0, min: 0, max: 360 },
    status: {
      type: String,
      enum: ['idle', 'assigned', 'enroute', 'delivered', 'blocked'],
      default: 'idle',
    },
    assignedOrderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    lastUpdated: { type: Date, default: Date.now },
    canCrossFlood: { type: Boolean, default: false },
  },
  { timestamps: true }
);

VehicleSchema.index({ currentLocation: '2dsphere' });
VehicleSchema.index({ status: 1, type: 1 });
VehicleSchema.index({ status: 1, assignedOrderId: 1 });

export const Vehicle = mongoose.model<IVehicle>('Vehicle', VehicleSchema);

