import { Redis } from 'ioredis';
import { config } from '../config.js';

export const redis = new Redis(config.REDIS_URL);
export const redisSub = new Redis(config.REDIS_URL);

export async function connectRedis() {
  if (redis.status !== 'ready') await redis.connect();
}

export async function disconnectRedis() {
  await redis.quit();
  await redisSub.quit();
}
