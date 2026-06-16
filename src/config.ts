import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(8000),
  DATABASE_URL: z.string(),
  REDIS_URL: z.string(),
  REDIS_GEO_KEY: z.string().default('riders_geo'),
  MAX_SEARCH_RADIUS_KM: z.coerce.number().default(5),
  MAX_RIDERS_PER_SEARCH: z.coerce.number().default(20),
  MAX_ORDERS_PER_RIDER: z.coerce.number().default(2),
  BATCH_DIRECTION_THRESHOLD: z.coerce.number().default(0.5),
  NUM_SIMULATED_RIDERS: z.coerce.number().default(200),
  CITY_CENTER_LAT: z.coerce.number().default(12.9716),
  CITY_CENTER_LNG: z.coerce.number().default(77.5946),
  CITY_SPREAD_DEGREES: z.coerce.number().default(0.1)
});

export const config = envSchema.parse(process.env);

// Type safe logger matching your Python requirement
export const logger = {
  info: (msg: string, meta?: any) => console.log(JSON.stringify({ level: 'INFO', timestamp: new Date(), msg, ...meta })),
  error: (msg: string, meta?: any) => console.error(JSON.stringify({ level: 'ERROR', timestamp: new Date(), msg, ...meta })),
  warn: (msg: string, meta?: any) => console.warn(JSON.stringify({ level: 'WARN', timestamp: new Date(), msg, ...meta }))
};
