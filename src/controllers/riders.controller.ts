import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../database/prisma.service.js';

export async function riderRoutes(fastify: FastifyInstance) {
  fastify.get('/riders', async (request: FastifyRequest<{ Querystring: { limit?: string, offset?: string } }>) => {
    const limit = parseInt(request.query.limit || '10');
    const offset = parseInt(request.query.offset || '0');
    return await prisma.rider.findMany({ take: limit, skip: offset });
  });

  fastify.get('/riders/:id/assignments', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const assignments = await prisma.assignment.findMany({
      where: { riderId: request.params.id },
      include: { order: true }
    });
    return assignments;
  });

  fastify.get('/metrics', async () => {
    const totalOrders = await prisma.order.count();
    const totalAssigned = await prisma.order.count({ where: { status: 'assigned' } });
    const batchedOrders = await prisma.assignment.count({ where: { isBatched: true } });
    
    const aggregations = await prisma.assignment.aggregate({
      _avg: { assignmentLatencyMs: true }
    });

    const allAssignments = await prisma.assignment.findMany({ select: { assignmentLatencyMs: true } });
    const latencies = allAssignments.map(a => a.assignmentLatencyMs).sort((a, b) => a - b);
    
    const getPercentile = (p: number) => {
      if (latencies.length === 0) return 0;
      const idx = Math.floor((p / 100) * latencies.length);
      return latencies[idx >= latencies.length ? latencies.length - 1 : idx];
    };

    const availableRiders = await prisma.rider.count({ where: { status: 'available' } });
    const busyRiders = await prisma.rider.count({ where: { status: 'busy' } });

    return {
      total_orders: totalOrders,
      total_assigned: totalAssigned,
      batched_orders: batchedOrders,
      batch_rate_pct: totalOrders > 0 ? (batchedOrders / totalOrders) * 100 : 0,
      avg_assignment_latency_ms: aggregations._avg.assignmentLatencyMs || 0,
      p50_ms: getPercentile(50),
      p95_ms: getPercentile(95),
      p99_ms: getPercentile(99),
      available_riders: availableRiders,
      busy_riders: busyRiders
    };
  });
}
