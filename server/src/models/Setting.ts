import mongoose, { Schema, Document } from 'mongoose';

export interface ISetting extends Document {
  key: string;
  rainfallThresholdMm: number;
  windThresholdKmh: number;
  autoApproveMaxRiskScore: number;
  requireHumanApprovalForCritical: boolean;
  orchestratorEnabled: boolean;
  notificationsEnabled: boolean;
  soundAlertsEnabled: boolean;
  weatherPollIntervalSec: number;
  updatedAt: Date;
}

const SettingSchema = new Schema<ISetting>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    rainfallThresholdMm: { type: Number, default: 65, min: 10, max: 300 },
    windThresholdKmh: { type: Number, default: 55, min: 20, max: 200 },
    autoApproveMaxRiskScore: { type: Number, default: 45, min: 0, max: 100 },
    requireHumanApprovalForCritical: { type: Boolean, default: false },
    orchestratorEnabled: { type: Boolean, default: true },
    notificationsEnabled: { type: Boolean, default: true },
    soundAlertsEnabled: { type: Boolean, default: false },
    weatherPollIntervalSec: { type: Number, default: 180, min: 30, max: 3600 },
  },
  { timestamps: true }
);

export const Setting = mongoose.model<ISetting>('Setting', SettingSchema);

export async function getGlobalSettings(): Promise<ISetting> {
  let doc = await Setting.findOne({ key: 'global' });
  if (!doc) {
    doc = await Setting.create({ key: 'global' });
  }
  return doc;
}

