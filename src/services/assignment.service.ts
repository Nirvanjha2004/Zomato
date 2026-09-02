import { Order, Assignment } from '@prisma/client';
import { prisma } from '../database/prisma.service.js';
import { geoService } from './geo.service.js';
import { batchService } from './batch.service.js';
import { redis } from '../database/redis.service.js';
import { config, logger } from '../config.js';

export class NoRiderAvailableError extends Error {
  constructor() { super('No candidate riders available near restaurant location'); }
}

export const assignmentEngine = {
  async assignOrder(order: Order): Promise<Assignment> {
    const startTime = Date.now();

    // Step 1: GEOSEARCH
    const nearbyRiderIds = await geoService.searchRiders(
      order.restaurantLat,
      order.restaurantLng,
      config.MAX_SEARCH_RADIUS_KM,
      config.MAX_RIDERS_PER_SEARCH
    );

    // Step 2: Extract real-time profiles from database
    const candidateRiders = await prisma.rider.findMany({
      where: {
        id: { in: nearbyRiderIds },
        activeOrderCount: { lt: config.MAX_ORDERS_PER_RIDER }
      }
    });

    // Step 3: Check batching priority
    const batchedRider = await batchService.findBatchCandidate(order, candidateRiders);
    if (batchedRider) {
      return await this.executeAssignment(order, batchedRider, true, startTime);
    }

    // Step 4: Score & allocate raw available riders
    const availableRiders = candidateRiders.filter(r => r.activeOrderCount === 0);
    if (availableRiders.length === 0) {
      // dead-letter retry logic context via standard redis fallback pool
      await redis.lpush('order_dead_letter_queue', order.id);
      throw new NoRiderAvailableError();
    }

    // Redis output is pre-sorted ASC by distance. Find match.
    const bestRiderId = nearbyRiderIds.find(id => availableRiders.some(r => r.id === id));
    const bestRider = availableRiders.find(r => r.id === bestRiderId) || availableRiders[0];

    return await this.executeAssignment(order, bestRider, false, startTime);
  },

  async executeAssignment(order: Order, rider: any, isBatched: boolean, startTime: number): Promise<Assignment> {
    const latency = Date.now() - startTime;

    // Isolate assignment inside transactional pipeline boundary 
    const [updatedOrder, updatedRider, assignment] = await prisma.$transaction([
      prisma.order.update({
        where: { id: order.id },
        data: { status: 'assigned', riderId: rider.id, assignedAt: new Date() }
      }),
      prisma.rider.update({
        where: { id: rider.id },
        data: {
          activeOrderCount: { increment: 1 },
          status: rider.activeOrderCount + 1 >= config.MAX_ORDERS_PER_RIDER ? 'busy' : 'available'
        }
      }),
      prisma.assignment.create({
        data: {
          orderId: order.id,
          riderId: rider.id,
          isBatched,
          assignmentLatencyMs: latency
        }
      })
    ]);

    const payload = {
      event: 'order_assigned',
      order_id: order.id,
      rider_id: rider.id,
      rider_name: rider.name,
      is_batched: isBatched,
      latency_ms: latency,
      rider_lat: rider.currentLat,
      rider_lng: rider.currentLng,
      restaurant_lat: order.restaurantLat,
      restaurant_lng: order.restaurantLng,
      delivery_lat: order.deliveryLat,
      delivery_lng: order.deliveryLng
    };

    await redis.publish('assignment_events', JSON.stringify(payload));
    logger.info('Order successfully assigned to rider', payload);

    return assignment;
  }
};
