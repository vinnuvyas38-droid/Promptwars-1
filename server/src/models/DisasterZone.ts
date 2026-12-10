import mongoose, { Schema, Document } from 'mongoose';

export type DisasterType = 'flood' | 'storm' | 'landslide' | 'roadblock' | 'fire';
export type DisasterSource = 'weather' | 'manual' | 'agent';

export interface IDisasterZone extends Document {
  name: string;
  type: DisasterType;
  polygon: {
    type: 'Polygon';
    coordinates: number[][][];
  };
  severity: number;
  source: DisasterSource;
  rainfallMm: number;
  windKmh: number;
  active: boolean;
  expiresAt: Date;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

const DisasterZoneSchema = new Schema<IDisasterZone>(
  {
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['flood', 'storm', 'landslide', 'roadblock', 'fire'],
      required: true,
    },
    polygon: {
      type: {
        type: String,
        enum: ['Polygon'],
        required: true,
        default: 'Polygon',
      },
      coordinates: {
        type: [[[Number]]],
        required: true,
      },
    },
    severity: { type: Number, required: true, min: 1, max: 5 },
    source: {
      type: String,
      enum: ['weather', 'manual', 'agent'],
      required: true,
    },
    rainfallMm: { type: Number, default: 0, min: 0 },
    windKmh: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 6 * 60 * 60 * 1000),
    },
    description: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

DisasterZoneSchema.index({ polygon: '2dsphere' });
DisasterZoneSchema.index({ active: 1, severity: -1, createdAt: -1 });

export const DisasterZone = mongoose.model<IDisasterZone>('DisasterZone', DisasterZoneSchema);

