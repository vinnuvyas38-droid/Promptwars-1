import { Request, Response } from 'express';
import { z } from 'zod';
import { AgentLog, Alert, Order, ReliefCenter, Vehicle } from '../models';
import { emitEvent } from '../realtime/socket';
import { parsePagination, paginatedResponse } from '../utils/pagination';
import { validateBody } from '../utils/validate';
import { approveOrderSchema, createOrderSchema } from '../validators/schemas';

const rejectOrderSchema = z
  .object({
    rejectedBy: z.string().min(1).optional().default('Command Operator'),
    reason: z.string().min(3).max(500),
  })
  .strict();

const deliverOrderSchema = z
  .object({
    recipientName: z.string().min(2).max(120).optional().default('Relief Center Officer'),
    notes: z.string().max(500).optional().default('Delivered and verified at relief center'),
    photoDataUrl: z.string().max(2_500_000).optional(),
    confirmedBy: z.string().max(120).optional().default('Field Driver'),
  })
  .strict();

export async function listOrders(req: Request, res: Response): Promise<void> {
  const pagination = parsePagination(req);
  const filter: Record<string, unknown> = {};

  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;
  if (req.query.approvalRequired !== undefined) {
    filter.approvalRequired = req.query.approvalRequired === 'true';
  }

  const [items, total] = await Promise.all([
    Order.find(filter)
      .select('orderNumber items supplierId destinationCenterId vehicleId status priority route approvalRequired approvedBy rejectedBy rejectionReason decisionExplanation deliveryProof timeline createdBy createdAt')
      .populate('supplierId', 'name type district location')
      .populate('destinationCenterId', 'name type district location population')
      .populate('vehicleId', 'vehicleId type status currentLocation driverName')
      .sort({ createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Order.countDocuments(filter),
  ]);

  res.json(paginatedResponse(items, total, pagination));
}

export async function getOrder(req: Request, res: Response): Promise<void> {
  const order = await Order.findById(req.params.id)
    .populate('supplierId')
    .populate('destinationCenterId')
    .populate('vehicleId');
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  res.json({ data: order });
}

export async function createOrder(req: Request, res: Response): Promise<void> {
  const payload = validateBody(createOrderSchema, req, res);
  if (!payload) return;

  const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`;
  const order = await Order.create({
    ...payload,
    orderNumber,
    timeline: [
      {
        status: payload.status,
        time: new Date(),
        note: `Order created by ${payload.createdBy}`,
      },
    ],
  });

  if (payload.vehicleId) {
    await Vehicle.findByIdAndUpdate(payload.vehicleId, {
      status: payload.status === 'in_transit' ? 'enroute' : 'assigned',
      assignedOrderId: order._id,
      lastUpdated: new Date(),
    });
  }

  const populated = await Order.findById(order._id)
    .populate('supplierId', 'name type district location')
    .populate('destinationCenterId', 'name type district location')
    .populate('vehicleId', 'vehicleId type status currentLocation');

  emitEvent('order:updated', populated);
  res.status(201).json({ data: populated });
}

export async function approveOrder(req: Request, res: Response): Promise<void> {
  const payload = validateBody(approveOrderSchema, req, res);
  if (!payload) return;

  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  order.status = order.vehicleId ? 'dispatched' : 'approved';
  order.approvalRequired = false;
  order.approvedBy = payload.approvedBy ?? 'Command Operator';
  order.timeline.push({
    status: order.status,
    time: new Date(),
    note: payload.note || `Approved by ${payload.approvedBy} and cleared for dispatch`,
  });
  await order.save();

  if (order.vehicleId) {
    await Vehicle.findByIdAndUpdate(order.vehicleId, {
      status: 'enroute',
      assignedOrderId: order._id,
      lastUpdated: new Date(),
    });
  }

  const populated = await Order.findById(order._id)
    .populate('supplierId', 'name type district location')
    .populate('destinationCenterId', 'name type district location')
    .populate('vehicleId', 'vehicleId type status currentLocation');

  emitEvent('order:updated', populated);
  res.json({ data: populated });
}

export async function rejectOrder(req: Request, res: Response): Promise<void> {
  const payload = validateBody(rejectOrderSchema, req, res);
  if (!payload) return;

  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  order.status = 'rejected';
  order.approvalRequired = false;
  order.rejectedBy = payload.rejectedBy;
  order.rejectionReason = payload.reason;
  order.timeline.push({
    status: 'rejected',
    time: new Date(),
    note: `Rejected by ${payload.rejectedBy}: ${payload.reason}`,
  });
  await order.save();

  if (order.vehicleId) {
    await Vehicle.findByIdAndUpdate(order.vehicleId, {
      status: 'idle',
      assignedOrderId: null,
      lastUpdated: new Date(),
    });
  }

  const log = await AgentLog.create({
    agent: 'HumanCommandOperator',
    action: 'REJECT_HIGH_RISK_ORDER',
    reasoning: `Operator ${payload.rejectedBy} rejected ${order.orderNumber}. Reason: ${payload.reason}`,
    confidence: 1,
    inputSummary: order.orderNumber,
    outputSummary: 'Order rejected and vehicle released',
    durationMs: 20,
  });
  emitEvent('agent:log', log);

  const populated = await Order.findById(order._id)
    .populate('supplierId', 'name type district location')
    .populate('destinationCenterId', 'name type district location')
    .populate('vehicleId', 'vehicleId type status currentLocation');

  emitEvent('order:updated', populated);
  res.json({ data: populated });
}

export async function deliverOrderWithProof(req: Request, res: Response): Promise<void> {
  const payload = validateBody(deliverOrderSchema, req, res);
  if (!payload) return;

  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  order.status = 'delivered';
  order.deliveryProof = {
    photoDataUrl: payload.photoDataUrl,
    recipientName: payload.recipientName,
    notes: payload.notes,
    confirmedAt: new Date(),
    confirmedBy: payload.confirmedBy,
  };
  order.timeline.push({
    status: 'delivered',
    time: new Date(),
    note: `Delivery confirmed by ${payload.confirmedBy} (signed by ${payload.recipientName})`,
  });
  await order.save();

  if (order.vehicleId) {
    const vehicle = await Vehicle.findByIdAndUpdate(
      order.vehicleId,
      { status: 'idle', speedKmh: 0, assignedOrderId: null, lastUpdated: new Date() },
      { new: true }
    );
    if (vehicle) emitEvent('vehicle:position', vehicle);
  }

  const center = await ReliefCenter.findById(order.destinationCenterId);
  if (center) {
    for (const deliveredItem of order.items) {
      const need = center.needs.find((n) => n.item.toLowerCase() === deliveredItem.item.toLowerCase());
      if (need) {
        need.quantityReceived = Math.min(need.quantityNeeded, need.quantityReceived + deliveredItem.quantity);
      }
    }
    await center.save();
  }

  const alert = await Alert.create({
    type: 'order_delivered',
    severity: 'low',
    message: `${order.orderNumber} delivered with proof (recipient: ${payload.recipientName}).`,
    relatedId: String(order._id),
  });
  emitEvent('alert:new', alert);

  const populated = await Order.findById(order._id)
    .populate('supplierId', 'name type district location')
    .populate('destinationCenterId', 'name type district location')
    .populate('vehicleId', 'vehicleId type status currentLocation');

  emitEvent('order:updated', populated);
  res.json({ data: populated });
}
