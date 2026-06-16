import { prisma } from '../src/database/prisma.service.js';
import { geoService } from '../src/services/geo.service.js';
import { config, logger } from '../src/config.js';

async function seed() {
  await prisma.$connect();
  
  // Wipe existing tables to ensure absolute execution idempotency
  await prisma.assignment.deleteMany({});
  await prisma.order.deleteMany({});
  await prisma.rider.deleteMany({});

  logger.info(`Seeding ${config.NUM_SIMULATED_RIDERS} sample riders in Bangalore context...`);

  for (let i = 1; i <= config.NUM_SIMULATED_RIDERS; i++) {
    const lat = config.CITY_CENTER_LAT + (Math.random() - 0.5) * config.CITY_SPREAD_DEGREES;
    const lng = config.CITY_CENTER_LNG + (Math.random() - 0.5) * config.CITY_SPREAD_DEGREES;

    const rider = await prisma.rider.create({
      data: {
        name: `Rider Profile Asset #${i}`,
        currentLat: lat,
        currentLng: lng,
        status: 'available',
        activeOrderCount: 0
      }
    });

    await geoService.updateRiderLocation(rider.id, lat, lng);
  }

  logger.info('Data seeding phase completed successfully.');
  await prisma.$disconnect();
  process.exit(0);
}

seed().catch(console.error);
