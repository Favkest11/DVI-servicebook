import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadReport, type ReportData } from '@/lib/report';
import { categoryLabel, SEVERITY_META, type Severity } from '@/lib/constants';
import { formatDate, formatMileage, formatMoney, formatPhone, plural, vehicleLabel } from '@/lib/format';
import { cx, Plate, SeverityDot } from '@/components/ui';
import { PhotoLightbox } from './Lightbox';

// The report is always read from the DB (no static caching for secret links)
export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ i?: string; tab?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const data = await loadReport(token);
  return {
    title: data ? `Inspection report — ${data.station.name}` : 'Report not found',
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
  };
}

type Item = NonNullable<ReportData['current']>['items'][number];

export default async function ReportPage({ params, searchParams }: Props) {
  const { token } = await params;
  const { i: selectedId, tab } = await searchParams;
  const data = await loadReport(token, selectedId);
  if (!data) notFound();

  const { station, vehicle, current, history, clientName } = data;
  const showHistory = tab === 'history' || !current;
  const base = `/report/${token}`;

  return (
    <div className="min-h-screen bg-slate-100">
      {station.isDemo && (
        <p className="bg-brand-50 px-4 py-2.5 text-center text-sm text-brand-900">
          Demo report with fictional data.{' '}
          <Link href="/dashboard" className="font-semibold underline underline-offset-2">
            Open the shop side
          </Link>
        </p>
      )}
      {/* Shop header */}
      <header className="bg-gradient-to-br from-brand-900 to-brand-700 px-4 pb-16 pt-6 text-white">
        <div className="mx-auto max-w-xl">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-medium uppercase tracking-widest text-white/60">Auto repair shop</div>
              <div className="mt-0.5 text-xl font-bold leading-tight">{station.name}</div>
              <div className="mt-1 text-sm text-white/75">{station.address}</div>
            </div>
            <a
              href={`tel:${station.phone}`}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-sm font-bold text-brand-700 shadow-lg active:scale-95"
            >
              📞 Call shop
            </a>
          </div>
          <div className="mt-1 text-sm text-white/75">{formatPhone(station.phone)}</div>
        </div>
      </header>

      <main className="mx-auto -mt-12 max-w-xl space-y-4 px-4 pb-12">
        {/* Vehicle */}
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-slate-500">{clientName}, your vehicle</div>
              <h1 className="truncate text-lg font-bold">{vehicleLabel(vehicle)}</h1>
            </div>
            <Plate value={vehicle.licensePlate} />
          </div>

          {/* Tabs */}
          <div className="mt-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
            <Link
              href={current ? `${base}?i=${current.id}` : base}
              className={cx('rounded-lg py-2 text-center', !showHistory ? 'bg-white shadow' : 'text-slate-500')}
              scroll={false}
            >
              Inspection report
            </Link>
            <Link
              href={`${base}?tab=history${current ? `&i=${current.id}` : ''}`}
              className={cx('rounded-lg py-2 text-center', showHistory ? 'bg-white shadow' : 'text-slate-500')}
              scroll={false}
            >
              Service history · {history.length}
            </Link>
          </div>
        </section>

        {showHistory ? (
          <HistoryTimeline history={history} base={base} currentId={current?.id ?? null} />
        ) : (
          current && <InspectionReport inspection={current} />
        )}

        <footer className="pt-4 text-center text-xs text-slate-400">
          Report prepared by {station.name}. This link is personal — please don’t share it with others.
        </footer>
      </main>
    </div>
  );
}

/* ───────────── Single inspection report ───────────── */

function InspectionReport({ inspection }: { inspection: NonNullable<ReportData['current']> }) {
  const items = inspection.items;
  const red = items.filter((i) => i.severity === 'RED');
  const yellow = items.filter((i) => i.severity === 'YELLOW');
  const green = items.filter((i) => i.severity === 'GREEN');
  const total = [...red, ...yellow].reduce((s, i) => s + (i.estimatedCost ?? 0), 0);

  return (
    <>
      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Inspected {formatDate(inspection.inspectionDate)}</span>
          <span>{formatMileage(inspection.mileage)}</span>
        </div>

        {/* Traffic light summary */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <SummaryTile severity="RED" count={red.length} label="urgent" />
          <SummaryTile severity="YELLOW" count={yellow.length} label="soon" />
          <SummaryTile severity="GREEN" count={green.length} label="OK" />
        </div>

        {total > 0 && (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
            <span className="text-slate-600">Estimated cost of recommended work</span>
            <span className="font-bold">{formatMoney(total)}</span>
          </div>
        )}

        {inspection.summary && (
          <div className="mt-3 rounded-xl border border-slate-200 p-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Technician’s summary{inspection.mechanic?.name ? ` · ${inspection.mechanic.name}` : ''}
            </div>
            <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-slate-800">{inspection.summary}</p>
          </div>
        )}
      </section>

      {(inspection.nextServiceDate || inspection.nextServiceMileage != null) && (
        <section className="flex items-center gap-3 rounded-2xl bg-brand-600 p-4 text-white shadow-sm">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-xl">🗓️</div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-white/70">Next scheduled service</div>
            <div className="font-bold">
              {inspection.nextServiceDate && formatDate(inspection.nextServiceDate)}
              {inspection.nextServiceDate && inspection.nextServiceMileage != null && ' or '}
              {inspection.nextServiceMileage != null && `at ${formatMileage(inspection.nextServiceMileage)}`}
            </div>
            <div className="text-xs text-white/70">whichever comes first — we’ll remind you in advance</div>
          </div>
        </section>
      )}

      {red.length > 0 && <IssueGroup severity="RED" title="Needs immediate attention" items={red} />}
      {yellow.length > 0 && <IssueGroup severity="YELLOW" title="Recommended soon" items={yellow} />}

      {green.length > 0 && (
        <details className="group rounded-2xl bg-white shadow-sm">
          <summary className="flex cursor-pointer items-center justify-between p-4">
            <span className="flex items-center gap-2 font-semibold">
              <SeverityDot severity="GREEN" />
              Checked & OK · {green.length}
            </span>
            <span className="text-sm font-medium text-slate-500 group-open:hidden">Show</span>
            <span className="hidden text-sm font-medium text-slate-500 group-open:inline">Hide</span>
          </summary>
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {green.map((i) => (
              <li key={i.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-slate-800">{i.title}</span>
                  <span className="shrink-0 text-xs text-slate-400">{categoryLabel(i.category)}</span>
                </div>
                {i.comment && <p className="mt-1 text-sm text-slate-500">{i.comment}</p>}
                {i.photoUrl && (
                  <div className="mt-2 max-w-[200px]">
                    <PhotoLightbox src={i.photoUrl} alt={i.title} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function SummaryTile({ severity, count, label }: { severity: Severity; count: number; label: string }) {
  const styles: Record<Severity, string> = {
    RED: 'bg-red-50 text-red-700 ring-red-100',
    YELLOW: 'bg-amber-50 text-amber-800 ring-amber-100',
    GREEN: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  };
  return (
    <div className={cx('rounded-xl px-2 py-3 text-center ring-1', styles[severity])}>
      <div className="text-2xl font-extrabold leading-none">{count}</div>
      <div className="mt-1 text-xs font-medium">{label}</div>
    </div>
  );
}

function IssueGroup({ severity, title, items }: { severity: Severity; title: string; items: Item[] }) {
  const meta = SEVERITY_META[severity];
  return (
    <section className="space-y-2">
      <h2 className={cx('flex items-center gap-2 px-1 text-sm font-bold uppercase tracking-wide', meta.text)}>
        <SeverityDot severity={severity} />
        {title}
      </h2>
      {items.map((i) => (
        <article key={i.id} className={cx('rounded-2xl border bg-white p-4 shadow-sm', meta.card)}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-500">{categoryLabel(i.category)}</div>
              <h3 className="text-base font-bold leading-snug text-slate-900">{i.title}</h3>
            </div>
            {i.estimatedCost != null && (
              <div className="shrink-0 text-right">
                <div className="text-[11px] text-slate-500">est. cost</div>
                <div className="font-bold">{formatMoney(i.estimatedCost)}</div>
              </div>
            )}
          </div>
          {i.comment && <p className="mt-2 text-[15px] leading-relaxed text-slate-700">{i.comment}</p>}
          {i.photoUrl && (
            <div className="mt-3">
              <PhotoLightbox src={i.photoUrl} alt={i.title} />
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

/* ───────────── Digital service history ───────────── */

function HistoryTimeline({
  history,
  base,
  currentId,
}: {
  history: ReportData['history'];
  base: string;
  currentId: string | null;
}) {
  if (history.length === 0) {
    return (
      <section className="rounded-2xl bg-white p-6 text-center text-sm text-slate-600 shadow-sm">
        No service history yet.
      </section>
    );
  }
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="font-bold">Service history</h2>
      <ol className="relative mt-4 space-y-5 border-l-2 border-slate-200 pl-5">
        {history.map((h) => {
          const red = h.items.filter((i) => i.severity === 'RED').length;
          const yellow = h.items.filter((i) => i.severity === 'YELLOW').length;
          const green = h.items.filter((i) => i.severity === 'GREEN').length;
          const dot = red ? 'bg-red-500' : yellow ? 'bg-amber-400' : 'bg-emerald-500';
          return (
            <li key={h.id} className="relative">
              <span className={cx('absolute -left-[27px] top-1 h-3.5 w-3.5 rounded-full ring-4 ring-white', dot)} />
              <Link href={`${base}?i=${h.id}`} className="-m-2 block rounded-xl p-2 active:bg-slate-50">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{formatDate(h.inspectionDate)}</span>
                  {h.id === currentId && (
                    <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                      current report
                    </span>
                  )}
                </div>
                <div className="text-sm text-slate-600">
                  {formatMileage(h.mileage)}
                  {h.mechanic?.name ? ` · technician ${h.mechanic.name}` : ''}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {red > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-800">{red} urgent</span>}
                  {yellow > 0 && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">
                      {yellow} {plural(yellow, 'recommendation')}
                    </span>
                  )}
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">{green} OK</span>
                </div>
                {h.summary && <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{h.summary}</p>}
                <span className="mt-1 inline-block text-sm font-semibold text-brand-600">View report →</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
