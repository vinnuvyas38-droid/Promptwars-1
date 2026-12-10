import mongoose, { Schema, Document, Types } from 'mongoose';
import { PriorityLevel } from './ReliefCenter';

export type OrderStatus =
  | 'proposed'
  | 'approved'
  | 'dispatched'
  | 'in_transit'
  | 'delivered'
  | 'failed'
  | 'rerouted'
  | 'rejected';

export interface IOrderItem {
  item: string;
  category?: string;
  quantity: number;
  unit: string;
}

export interface IOrderTimelineEntry {
  status: OrderStatus;
  time: Date;
  note: string;
}

export interface IOrderRoute {
  geometry: {
    type: 'LineString';
    coordinates: number[][];
  };
  distanceKm: number;
  etaMin: number;
  riskScore: number;
  avoidedZones: Types.ObjectId[];
}

export interface IDecisionAlternative {
  supplierName: string;
  vehicleId?: string;
  routeDistanceKm: number;
  riskScore: number;
  matchScore: number;
  rejectedReason: string;
}

export interface IDecisionExplanation {
  summary: string;
  priorityScore: number;
  provider: string;
  alternativesConsidered: IDecisionAlternative[];
}

export interface IDeliveryProof {
  photoDataUrl?: string;
  recipientName?: string;
  notes?: string;
  confirmedAt?: Date;
  confirmedBy?: string;
}

export interface IOrder extends Document {
  orderNumber: string;
  items: IOrderItem[];
  supplierId: Types.ObjectId;
  destinationCenterId: Types.ObjectId;
  vehicleId: Types.ObjectId | null;
  status: OrderStatus;
  priority: PriorityLevel;
  route: IOrderRoute;
  approvalRequired: boolean;
  approvedBy: string | null;
  rejectedBy: string | null;
  rejectionReason: string | null;
  decisionExplanation?: IDecisionExplanation;
  deliveryProof?: IDeliveryProof;
  timeline: IOrderTimelineEntry[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const OrderItemSchema = new Schema<IOrderItem>(
  {
    item: { type: String, required: true, trim: true },
    category: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unit: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const OrderTimelineSchema = new Schema<IOrderTimelineEntry>(
  {
    status: {
      type: String,
      enum: ['proposed', 'approved', 'dispatched', 'in_transit', 'delivered', 'failed', 'rerouted', 'rejected'],
      required: true,
    },
    time: { type: Date, default: Date.now },
    note: { type: String, required: true },
  },
  { _id: false }
);

const DecisionAlternativeSchema = new Schema<IDecisionAlternative>(
  {
    supplierName: { type: String, required: true },
    vehicleId: { type: String },
    routeDistanceKm: { type: Number, default: 0 },
    riskScore: { type: Number, default: 0 },
    matchScore: { type: Number, default: 0 },
    rejectedReason: { type: String, required: true },
  },
  { _id: false }
);

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, trim: true },
    items: { type: [OrderItemSchema], required: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    destinationCenterId: { type: Schema.Types.ObjectId, ref: 'ReliefCenter', required: true },
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', default: null },
    status: {
      type: String,
      enum: ['proposed', 'approved', 'dispatched', 'in_transit', 'delivered', 'failed', 'rerouted', 'rejected'],
      default: 'proposed',
    },
    priority: {
      type: String,
      enum: ['critical', 'high', 'medium', 'low'],
      default: 'high',
    },
    route: {
      geometry: {
        type: {
          type: String,
          enum: ['LineString'],
          default: 'LineString',
        },
        coordinates: {
          type: [[Number]],
          default: [],
        },
      },
      distanceKm: { type: Number, default: 0, min: 0 },
      etaMin: { type: Number, default: 0, min: 0 },
      riskScore: { type: Number, default: 0, min: 0, max: 100 },
      avoidedZones: [{ type: Schema.Types.ObjectId, ref: 'DisasterZone' }],
    },
    approvalRequired: { type: Boolean, default: false },
    approvedBy: { type: String, default: null },
    rejectedBy: { type: String, default: null },
    rejectionReason: { type: String, default: null },
    decisionExplanation: {
      summary: { type: String },
      priorityScore: { type: Number, default: 50 },
      provider: { type: String, default: 'rule-based-fallback' },
      alternativesConsidered: { type: [DecisionAlternativeSchema], default: [] },
    },
    deliveryProof: {
      photoDataUrl: { type: String },
      recipientName: { type: String },
      notes: { type: String },
      confirmedAt: { type: Date },
      confirmedBy: { type: String },
    },
    timeline: { type: [OrderTimelineSchema], default: [] },
    createdBy: { type: String, required: true, default: 'OrderCoordinatorAgent' },
  },
  { timestamps: true }
);

OrderSchema.index({ status: 1, priority: 1, createdAt: -1 });
OrderSchema.index({ destinationCenterId: 1, status: 1 });
OrderSchema.index({ createdAt: -1 });

export const Order = mongoose.model<IOrder>('Order', OrderSchema);
