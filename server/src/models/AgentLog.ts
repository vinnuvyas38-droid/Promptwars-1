import mongoose, { Schema, Document } from 'mongoose';

export interface IAgentLog extends Document {
  agent: string;
  action: string;
  reasoning: string;
  confidence: number;
  inputSummary: string;
  outputSummary: string;
  durationMs: number;
  timestamp: Date;
}

const AgentLogSchema = new Schema<IAgentLog>({
  agent: { type: String, required: true, trim: true },
  action: { type: String, required: true, trim: true },
  reasoning: { type: String, required: true },
  confidence: { type: Number, default: 0.9, min: 0, max: 1 },
  inputSummary: { type: String, required: true },
  outputSummary: { type: String, required: true },
  durationMs: { type: Number, default: 0, min: 0 },
  timestamp: { type: Date, default: Date.now },
});

AgentLogSchema.index({ timestamp: -1 });
AgentLogSchema.index({ agent: 1, timestamp: -1 });

export const AgentLog = mongoose.model<IAgentLog>('AgentLog', AgentLogSchema);

