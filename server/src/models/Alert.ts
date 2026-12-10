import mongoose, { Schema, Document } from 'mongoose';

export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface IAlert extends Document {
  type: string;
  severity: AlertSeverity;
  message: string;
  relatedId: string | null;
  acknowledged: boolean;
  createdAt: Date;
}

const AlertSchema = new Schema<IAlert>({
  type: { type: String, required: true, trim: true },
  severity: {
    type: String,
    enum: ['critical', 'high', 'medium', 'low'],
    default: 'medium',
  },
  message: { type: String, required: true },
  relatedId: { type: String, default: null },
  acknowledged: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

AlertSchema.index({ acknowledged: 1, createdAt: -1 });

export const Alert = mongoose.model<IAlert>('Alert', AlertSchema);

