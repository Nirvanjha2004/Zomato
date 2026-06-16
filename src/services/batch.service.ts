import { Order, Rider } from '@prisma/client';
import { prisma } from '../database/prisma.service.js';
import { config } from '../config.js';

export const batchService = {
  isDirectionCompatible(
    restaurant: [number, number],
    existingDelivery: [number, number],
    newDelivery: [number, number],
    threshold: number = config.BATCH_DIRECTION_THRESHOLD
  ): boolean {
    const v1 = [existingDelivery[0] - restaurant[0], existingDelivery[1] - restaurant[1]];
    const v2 = [newDelivery[0] - restaurant[0], newDelivery[1] - restaurant[1]];

    const norm1 = Math.sqrt(v1[0] * v1[0] + v1[1] * v1[1]);
    const norm2 = Math.sqrt(v2[0] * v2[0] + v2[1] * v2[1]);

    if (norm1 === 0 || norm2 === 0) return false;

    const dotProduct = v1[0] * v2[0] + v1[1] * v2[1];
    const cosAngle = dotProduct / (norm1 * norm2);

    return cosAngle > threshold;
  },

  async findBatchCandidate(newOrder: Order, candidateRiders: Rider[]): Promise<Rider | null> {
    const activeBusyRiders = candidateRiders.filter(r => r.activeOrderCount === 1);

    for (const rider of activeBusyRiders) {
      // Find the active ongoing order of this rider
      const activeOrder = await prisma.order.findFirst({
        where: { riderId: rider.id, status: { in: ['pending', 'assigned', 'picked_up'] } }
      });

      if (!activeOrder) continue;

      // Check if the restaurant is the same or within roughly ~500m (0.0045 degrees approx)
      const latDiff = Math.abs(activeOrder.restaurantLat - newOrder.restaurantLat);
      const lngDiff = Math.abs(activeOrder.restaurantLng - newOrder.restaurantLng);
      
      if (latDiff < 0.0045 && lngDiff < 0.0045) {
        const isCompatible = this.isDirectionCompatible(
          [newOrder.restaurantLat, newOrder.restaurantLng],
          [activeOrder.deliveryLat, activeOrder.deliveryLng],
          [newOrder.deliveryLat, newOrder.deliveryLng]
        );

        if (isCompatible) {
          return rider;
        }
      }
    }
    return null;
  }
};
