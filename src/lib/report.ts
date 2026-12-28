import { prisma } from './prisma';
import { TOKEN_RE } from './tokens';

/**
 * Data for the public read-only customer portal.
 * The token can be:
 *  - the shareToken of a specific inspection (Magic Link to a report), or
 *  - the vehicle's accessToken (link to the full service history).
 * Only completed inspections of THIS vehicle and minimal personal data are returned.
 */
export async function loadReport(token: string, selectedInspectionId?: string) {
  if (!TOKEN_RE.test(token)) return null;

  let vehicleId: string | null = null;
  let focusId: string | null = null;

  const byShare = await prisma.inspection.findUnique({
    where: { shareToken: token },
    select: { id: true, vehicleId: true, status: true },
  });
  if (byShare) {
    if (byShare.status !== 'COMPLETED') return null; // drafts are never visible to customers
    vehicleId = byShare.vehicleId;
    focusId = byShare.id;
  } else {
    const v = await prisma.vehicle.findUnique({ where: { accessToken: token }, select: { id: true } });
    if (v) vehicleId = v.id;
  }
  if (!vehicleId) return null;

  const vehicle = await prisma.vehicle.findUnique({
    where: { id: vehicleId },
    select: {
      make: true,
      model: true,
      year: true,
      licensePlate: true,
      client: {
        select: {
          name: true,
          station: { select: { name: true, phone: true, address: true, isDemo: true } },
        },
      },
    },
  });
  if (!vehicle) return null;

  const history = await prisma.inspection.findMany({
    where: { vehicleId, status: 'COMPLETED' },
    orderBy: { inspectionDate: 'desc' },
    select: {
      id: true,
      inspectionDate: true,
      mileage: true,
      nextServiceDate: true,
      nextServiceMileage: true,
      summary: true,
      mechanic: { select: { name: true } },
      items: {
        orderBy: { sortOrder: 'asc' },
        select: {
          id: true,
          category: true,
          title: true,
          severity: true,
          comment: true,
          photoUrl: true,
          estimatedCost: true,
        },
      },
    },
  });

  let current = null as (typeof history)[number] | null;
  if (selectedInspectionId) current = history.find((h) => h.id === selectedInspectionId) ?? null;
  if (!current && focusId) current = history.find((h) => h.id === focusId) ?? null;
  if (!current) current = history[0] ?? null;

  return {
    station: vehicle.client.station,
    clientName: vehicle.client.name,
    vehicle: { make: vehicle.make, model: vehicle.model, year: vehicle.year, licensePlate: vehicle.licensePlate },
    history,
    current,
  };
}

export type ReportData = NonNullable<Awaited<ReturnType<typeof loadReport>>>;
