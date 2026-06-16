import { redis } from '../database/redis.service.js';
import { config } from '../config.js';

export const geoService = {
  async updateRiderLocation(riderId: string, lat: number, lng: number): Promise<void> {
    await redis.geoadd(config.REDIS_GEO_KEY, lng, lat, riderId);
  },

  async searchRiders(lat: number, lng: number, radiusKm: number, count: number): Promise<string[]> {
    // ioredis parameters for modern GEOSEARCH command alternatives:
    // GEOSEARCH key FROMLONLAT lng lat BYRADIUS radius km ASC COUNT count
    const results = await redis.geosearch(
      config.REDIS_GEO_KEY,
      'FROMLONLAT',
      lng,
      lat,
      'BYRADIUS',
      radiusKm,
      'km',
      'ASC',
      'COUNT',
      count
    ) as string[];

    return results || [];
  }
};
