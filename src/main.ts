import Fastify from 'fastify';
import cors from '@fastify/cors';
import { config, logger } from './config.js';
import { connectPostgres } from './database/prisma.service.js';
import { connectRedis } from './database/redis.service.js';
import { orderRoutes } from './controllers/orders.controller.js';
import { riderRoutes } from './controllers/riders.controller.js';
import { eventRoutes } from './controllers/events.controller.js';

const fastify = Fastify({ logger: false });
await fastify.register(cors, { origin: '*' });

// Wire Routing Modules
await fastify.register(orderRoutes);
await fastify.register(riderRoutes);
await fastify.register(eventRoutes);

const start = async () => {
  try {
    await connectPostgres();
    await connectRedis();
    logger.info('Connected securely to PostgreSQL and Redis connection pools.');

    await fastify.listen({ port: config.PORT, host: '0.0.0.0' });
    logger.info(`Assignment Engine listening securely on interface 0.0.0.0:${config.PORT}`);
  } catch (err) {
    logger.error('Engine lifecycle crash during bootstrap phase', err);
    process.exit(1);
  }
};

start();
