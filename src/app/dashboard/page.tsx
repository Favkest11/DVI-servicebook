import Link from 'next/link';
import type { Metadata } from 'next';
import { requirePageSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { searchVehicles } from '@/lib/search';
import { formatDate, formatPhone, vehicleLabel } from '@/lib/format';
import { buttonPrimary, Card, inputClass, Plate, SeverityCounts, StatusBadge } from '@/components/ui';

export const metadata: Metadata = { title: 'Shop dashboard' };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requirePageSession();
  const { q = '' } = await searchParams;
  const query = q.trim().slice(0, 100);

  const [results, drafts, recent, pendingDue] = await Promise.all([
    query
      ? searchVehicles(session.stationId, query)
      : Promise.resolve([] as Awaited<ReturnType<typeof searchVehicles>>),
    prisma.inspection.findMany({
      where: { stationId: session.stationId, status: 'DRAFT' },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        vehicle: { include: { client: { select: { name: true } } } },
        items: { select: { severity: true } },
      },
    }),
    prisma.inspection.findMany({
      where: { stationId: session.stationId, status: 'COMPLETED' },
      orderBy: { inspectionDate: 'desc' },
      take: 15,
      include: {
        vehicle: { include: { client: { select: { name: true } } } },
        items: { select: { severity: true } },
        mechanic: { select: { name: true } },
      },
    }),
    prisma.reminder.count({
      where: { status: 'PENDING', dueDate: { lte: new Date() }, vehicle: { client: { stationId: session.stationId } } },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row">
        <form action="/dashboard" method="get" className="relative flex-1">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
          <input
            name="q"
            defaultValue={query}
            placeholder="Plate, customer name or phone"
            className={`${inputClass} pl-10`}
            autoComplete="off"
            enterKeyHint="search"
          />
        </form>
        <Link href="/dashboard/inspections/new" className={buttonPrimary}>
          <span className="text-lg leading-none">＋</span> New inspection
        </Link>
      </div>

      {pendingDue > 0 && (
        <Link
          href="/dashboard/reminders"
          className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <span>⏰ Reminders ready to send: <b>{pendingDue}</b></span>
          <span className="font-semibold">Open →</span>
        </Link>
      )}

      {query && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Search results for “{query}”
          </h2>
          {results.length === 0 ? (
            <Card className="p-5 text-center text-sm text-slate-600">
              Nothing found.{' '}
              <Link href="/dashboard/inspections/new" className="font-semibold text-brand-600">
                Add a new customer
              </Link>
            </Card>
          ) : (
            <ul className="space-y-2">
              {results.map((v) => (
                <li key={v.id}>
                  <Link href={`/dashboard/vehicles/${v.id}`}>
                    <Card className="flex items-center justify-between gap-3 p-4 transition hover:border-brand-500">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Plate value={v.licensePlate} />
                          <span className="font-semibold">{vehicleLabel(v)}</span>
                        </div>
                        <div className="mt-1 truncate text-sm text-slate-600">
                          {v.client.name} · {formatPhone(v.client.phone)}
                        </div>
                      </div>
                      <span className="text-slate-400">›</span>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {drafts.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">In progress</h2>
          <ul className="space-y-2">
            {drafts.map((i) => {
              const rated = i.items.filter((x) => x.severity).length;
              return (
                <li key={i.id}>
                  <Link href={`/dashboard/inspections/${i.id}`}>
                    <Card className="p-4 transition hover:border-brand-500">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Plate value={i.vehicle.licensePlate} />
                          <span className="font-semibold">{vehicleLabel(i.vehicle)}</span>
                        </div>
                        <StatusBadge status={i.status} />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-sm text-slate-600">
                        <span>{i.vehicle.client.name}</span>
                        <span>
                          Checked {rated} of {i.items.length}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-brand-500"
                          style={{ width: `${i.items.length ? Math.round((rated / i.items.length) * 100) : 0}%` }}
                        />
                      </div>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Recent inspections</h2>
        {recent.length === 0 ? (
          <Card className="p-6 text-center text-sm text-slate-600">
            No completed inspections yet. Start with “New inspection”.
          </Card>
        ) : (
          <ul className="space-y-2">
            {recent.map((i) => (
              <li key={i.id}>
                <Link href={`/dashboard/inspections/${i.id}`}>
                  <Card className="p-4 transition hover:border-brand-500">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <Plate value={i.vehicle.licensePlate} />
                        <span className="truncate font-semibold">{vehicleLabel(i.vehicle)}</span>
                      </div>
                      <SeverityCounts items={i.items} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-sm text-slate-600">
                      <span className="truncate">{i.vehicle.client.name}</span>
                      <span className="shrink-0">{formatDate(i.inspectionDate)}</span>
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
