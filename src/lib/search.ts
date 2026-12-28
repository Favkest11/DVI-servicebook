import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { normalizePlate } from './validation';

/**
 * Vehicle search by plate / VIN / make / model / customer name and phone
 * within one shop. Case-insensitive.
 */
export async function searchVehicles(stationId: string, rawQuery: string, take = 30) {
  const q = rawQuery.trim();
  if (!q) return [];

  const digits = q.replace(/\D/g, '');

  const or: Prisma.VehicleWhereInput[] = [
    { licensePlate: { contains: normalizePlate(q) } },
    { vin: { contains: q.toUpperCase() } },
    { make: { contains: q, mode: 'insensitive' } },
    { model: { contains: q, mode: 'insensitive' } },
    { client: { name: { contains: q, mode: 'insensitive' } } },
  ];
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
