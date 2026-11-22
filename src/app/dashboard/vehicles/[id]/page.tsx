import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePageSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatDate, formatMileage, formatPhone, vehicleLabel } from '@/lib/format';
import { Card, Plate, SeverityCounts, StatusBadge } from '@/components/ui';
import { CopyLinkButton } from '@/components/CopyButton';
import { StartInspectionButton } from './StartInspectionButton';

export const metadata: Metadata = { title: 'Vehicle' };

export default async function VehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePageSession();
  const { id } = await params;

  const vehicle = await prisma.vehicle.findFirst({
    where: { id, client: { stationId: session.stationId } },
    include: {
      client: true,
      inspections: {
        orderBy: { inspectionDate: 'desc' },
        include: { items: { select: { severity: true } }, mechanic: { select: { name: true } } },
      },
      reminders: { where: { status: 'PENDING' }, orderBy: { dueDate: 'asc' } },
    },
  });
  if (!vehicle) notFound();

  return (
    <div className="space-y-4">
      <Link href="/dashboard" className="text-sm font-medium text-slate-500">
        ← Back
      </Link>

      <Card className="p-4">
        <Plate value={vehicle.licensePlate} />
        <h1 className="mt-2 text-xl font-bold">{vehicleLabel(vehicle)}</h1>
        {vehicle.vin && <p className="mt-0.5 font-mono text-xs text-slate-500">VIN {vehicle.vin}</p>}
        <div className="mt-3 border-t border-slate-100 pt-3 text-sm">
          <div className="font-semibold">{vehicle.client.name}</div>
          <a href={`tel:${vehicle.client.phone}`} className="text-brand-600">
            {formatPhone(vehicle.client.phone)}
          </a>
          {vehicle.client.email && <span className="text-slate-500"> · {vehicle.client.email}</span>}
        </div>
        <div className="mt-4">
          <StartInspectionButton vehicleId={vehicle.id} />
        </div>
      </Card>

      <Card className="p-4">
        <h2 className="font-semibold">Digital service history</h2>
        <p className="mt-1 text-sm text-slate-600">
          A permanent read-only link for the customer to this vehicle's full inspection history.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <CopyLinkButton path={`/report/${vehicle.accessToken}`} />
          <a
            href={`/report/${vehicle.accessToken}`}
            target="_blank"
            rel="noopener"
            className="rounded-lg px-3 py-2 text-sm font-semibold text-brand-600 hover:bg-brand-50"
          >
            Open →
          </a>
        </div>
      </Card>

      {vehicle.reminders.length > 0 && (
        <Card className="p-4">
          <h2 className="font-semibold">Scheduled reminders</h2>
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
            {vehicle.reminders.map((r) => (
              <li key={r.id}>
                {formatDate(r.dueDate)} — {r.type === 'NEXT_SERVICE' ? 'scheduled service' : 'postponed repair'} (
                {r.channel === 'EMAIL' ? 'email' : 'SMS'})
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Inspection history</h2>
        {vehicle.inspections.length === 0 ? (
          <Card className="p-5 text-center text-sm text-slate-600">No inspections yet.</Card>
        ) : (
          <ul className="space-y-2">
            {vehicle.inspections.map((i) => (
              <li key={i.id}>
                <Link href={`/dashboard/inspections/${i.id}`}>
                  <Card className="flex items-center justify-between gap-3 p-4 transition hover:border-brand-500">
                    <div>
                      <div className="font-semibold">{formatDate(i.inspectionDate)}</div>
                      <div className="text-sm text-slate-600">
                        {formatMileage(i.mileage)} · {i.mechanic.name}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <StatusBadge status={i.status} />
                      <SeverityCounts items={i.items} />
                    </div>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
