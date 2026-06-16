import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { redisPub } from '../database/redis.service.js';

export async function eventRoutes(fastify: FastifyInstance) {
  fastify.get('/events', async (request: FastifyRequest, reply: FastifyReply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

    const channelHandler = (_channel: string, message: string) => {
      reply.raw.write(`data: ${message}\n\n`);
    };

    await redisPub.subscribe('assignment_events');
    redisPub.on('message', channelHandler);

    request.raw.on('close', async () => {
      redisPub.off('message', channelHandler);
    });
  });
}
