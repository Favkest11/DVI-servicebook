import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requirePageSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { toDateInput } from '@/lib/format';
import type { InspectionStatus, Severity } from '@/lib/constants';
import { InspectionEditor, type EditorInspection } from './InspectionEditor';

export const metadata: Metadata = { title: 'Inspection' };

export default async function InspectionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePageSession();
  const { id } = await params;

  const insp = await prisma.inspection.findFirst({
    where: { id, stationId: session.stationId },
    include: {
      items: { orderBy: { sortOrder: 'asc' } },
      vehicle: { include: { client: true } },
      mechanic: { select: { name: true } },
      station: { select: { name: true } },
    },
  });
  if (!insp) notFound();

  const data: EditorInspection = {
    id: insp.id,
    status: insp.status as InspectionStatus,
    shareToken: insp.shareToken,
    inspectionDate: insp.inspectionDate.toISOString(),
    mileage: insp.mileage,
    nextServiceDate: toDateInput(insp.nextServiceDate),
    nextServiceMileage: insp.nextServiceMileage,
    summary: insp.summary,
    mechanicName: insp.mechanic.name,
    stationName: insp.station.name,
    vehicle: {
      id: insp.vehicle.id,
      make: insp.vehicle.make,
      model: insp.vehicle.model,
      year: insp.vehicle.year,
      licensePlate: insp.vehicle.licensePlate,
    },
    client: { name: insp.vehicle.client.name, phone: insp.vehicle.client.phone, email: insp.vehicle.client.email },
    items: insp.items.map((i) => ({
      id: i.id,
      category: i.category,
      title: i.title,
      severity: (i.severity as Severity | null) ?? null,
      comment: i.comment,
      photoUrl: i.photoUrl,
      estimatedCost: i.estimatedCost,
    })),
  };

  return <InspectionEditor initial={data} />;
}
