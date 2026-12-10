import { Order } from '../models';

/**
 * Fetches an Order by ID with standard supplier, relief center, and vehicle projections populated.
 */
export async function findPopulatedOrderById(orderId: unknown) {
  return Order.findById(orderId)
    .populate('supplierId', 'name type district location')
    .populate('destinationCenterId', 'name type district location population')
    .populate('vehicleId', 'vehicleId type status currentLocation driverName');
}

