import { prisma } from '../database/prisma.service.js';
import { geoService } from '../services/geo.service.js';
import { config, logger } from '../config.js';

async function runSimulator() {
  await prisma.$connect();
  logger.info('Starting Rider Location Simulation loop...');

  const riders = await prisma.rider.findMany({ select: { id: true } });
  if (riders.length === 0) {
    logger.error('No riders found to simulate. Run data seeding pipeline first.');
    process.exit(1);
  }

  // Tracking dynamic run positions inside memory
  const livePositions = riders.map(r => ({
    id: r.id,
    lat: config.CITY_CENTER_LAT + (Math.random() - 0.5) * config.CITY_SPREAD_DEGREES,
    lng: config.CITY_CENTER_LNG + (Math.random() - 0.5) * config.CITY_SPREAD_DEGREES
  }));

  // Simulates incremental path riding changes every 3 seconds
  setInterval(async () => {
    for (const rider of livePositions) {
      rider.lat += (Math.random() - 0.5) * 0.002;
      rider.lng += (Math.random() - 0.5) * 0.002;

      await geoService.updateRiderLocation(rider.id, rider.lat, rider.lng);
    }
    logger.info(`Updated locations inside Redis GeoIndex for ${livePositions.length} riders.`);
  }, 3000);

  // Status random toggle loops to mimic dropoffs/breaks every 30 seconds
  setInterval(async () => {
    for (const rider of livePositions) {
      if (Math.random() > 0.85) {
        const nextStatus = Math.random() > 0.5 ? 'available' : 'busy';
        await prisma.rider.update({
          where: { id: rider.id },
          data: { status: nextStatus }
        });
      }
    }
    logger.info('Shuffled operational availability metrics for candidate riders.');
  }, 30000);
}

if (process.argv[1].endsWith('rider.simulator.ts') || process.argv[1].endsWith('rider.simulator.js')) {
  runSimulator().catch(console.error);
}
