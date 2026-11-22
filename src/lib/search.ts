import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { normalizePlate } from './validation';

/**
 * Vehicle search by plate / VIN / make / model / customer name and phone
 * within one shop. SQLite LIKE is case-insensitive only for ASCII,
 * so we also try a few capitalization variants.
 */
export async function searchVehicles(stationId: string, rawQuery: string, take = 30) {
  const q = rawQuery.trim();
  if (!q) return [];

  const variants = Array.from(
    new Set([q, q.toLowerCase(), q.toUpperCase(), q.charAt(0).toUpperCase() + q.slice(1).toLowerCase()]),
  );
  const digits = q.replace(/\D/g, '');

  const or: Prisma.VehicleWhereInput[] = [
    { licensePlate: { contains: normalizePlate(q) } },
    { vin: { contains: q.toUpperCase() } },
  ];
  for (const v of variants) {
    or.push({ make: { contains: v } }, { model: { contains: v } }, { client: { name: { contains: v } } });
  }
  if (digits.length >= 3) or.push({ client: { phone: { contains: digits } } });

  return prisma.vehicle.findMany({
    where: { client: { stationId }, OR: or },
    include: {
      client: { select: { id: true, name: true, phone: true } },
      inspections: {
        orderBy: { inspectionDate: 'desc' },
        take: 1,
        select: { id: true, status: true, inspectionDate: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take,
  });
}
