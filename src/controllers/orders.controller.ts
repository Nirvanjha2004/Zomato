import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../database/prisma.service.js';
import { CreateOrderSchema } from '../types/order.dto.js';
import { assignmentEngine } from '../services/assignment.service.js';

export async function orderRoutes(fastify: FastifyInstance) {
  fastify.post('/orders', async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = CreateOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.format() });
    }

    const order = await prisma.order.create({
      data: {
        restaurantLat: parsed.data.restaurant_lat,
        restaurantLng: parsed.data.restaurant_lng,
        deliveryLat: parsed.data.delivery_lat,
        deliveryLng: parsed.data.delivery_lng,
        status: 'pending'
      }
    });

    try {
      const assignment = await assignmentEngine.assignOrder(order);
      const rider = await prisma.rider.findUnique({ where: { id: assignment.riderId } });
      
      return reply.status(201).send({
        order_id: order.id,
        status: 'assigned',
        rider_id: rider?.id,
        rider_name: rider?.name,
        is_batched: assignment.isBatched,
        assignment_latency_ms: assignment.assignmentLatencyMs
      });
    } catch (err: any) {
      return reply.status(200).send({
        order_id: order.id,
        status: 'pending',
        message: err.message
      });
    }
  });

  fastify.get('/orders/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const order = await prisma.order.findUnique({
      where: { id: request.params.id },
      include: { assignments: true }
    });
    if (!order) return reply.status(404).send({ error: 'Order not found' });
    return order;
  });
}
