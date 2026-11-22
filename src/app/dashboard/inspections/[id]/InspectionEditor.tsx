'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CATEGORY_ORDER,
  CURRENCY_SYMBOL,
  DISTANCE_UNIT,
  categoryLabel,
  SEVERITIES,
  SEVERITY_META,
  type InspectionStatus,
  type Severity,
} from '@/lib/constants';
import { addMonths, formatDate, formatMoney, formatNumber, formatPhone, toDateInput, vehicleLabel } from '@/lib/format';
import { buttonPrimary, buttonSecondary, Card, cx, inputClass, Plate, SeverityDot, StatusBadge } from '@/components/ui';
import { PhotoUpload } from './PhotoUpload';
import { ShareDialog } from './ShareDialog';

export type EditorItem = {
  id: string;
  category: string;
  title: string;
  severity: Severity | null;
  comment: string | null;
  photoUrl: string | null;
  estimatedCost: number | null;
};

export type EditorInspection = {
  id: string;
  status: InspectionStatus;
  shareToken: string;
  inspectionDate: string;
  mileage: number | null;
  nextServiceDate: string | null; // YYYY-MM-DD
  nextServiceMileage: number | null;
  summary: string | null;
  mechanicName: string;
  stationName: string;
  vehicle: { id: string; make: string; model: string; year: number | null; licensePlate: string };
  client: { name: string; phone: string; email: string | null };
  items: EditorItem[];
};

type ItemPatch = Partial<Pick<EditorItem, 'severity' | 'comment' | 'estimatedCost' | 'photoUrl'>>;
type MetaPatch = {
  mileage?: number | null;
  nextServiceDate?: string | null;
  nextServiceMileage?: number | null;
  summary?: string | null;
};

const parseIntOrNull = (s: string): number | null => {
  const digits = s.replace(/[^\d]/g, '');
  return digits ? Number(digits) : null;
};

async function apiCall(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
  return data;
}

export function InspectionEditor({ initial }: { initial: EditorInspection }) {
  const router = useRouter();
  const [items, setItems] = useState<EditorItem[]>(initial.items);
  const [status, setStatus] = useState<InspectionStatus>(initial.status);
  const [meta, setMeta] = useState({
    mileage: initial.mileage,
    nextServiceDate: initial.nextServiceDate,
    nextServiceMileage: initial.nextServiceMileage,
    summary: initial.summary ?? '',
  });
  const [toast, setToast] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);
  const [completing, setCompleting] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);
  const pending = useRef(new Set<Promise<unknown>>());
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const readOnly = status !== 'DRAFT';
  const base = `/api/inspections/${initial.id}`;

  const showToast = useCallback((kind: 'error' | 'ok', text: string) => {
    setToast({ kind, text });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  /** Track the request so "Complete" waits for all pending saves */
  const track = useCallback(<T,>(p: Promise<T>): Promise<T> => {
    pending.current.add(p);
    p.finally(() => pending.current.delete(p)).catch(() => undefined);
    return p;
  }, []);

  const patchItem = useCallback(
    async (itemId: string, patch: ItemPatch) => {
      const prev = itemsRef.current.find((it) => it.id === itemId);
      setItems((list) => list.map((it) => (it.id === itemId ? { ...it, ...patch } : it)));
      try {
        await track(apiCall(`${base}/items/${itemId}`, 'PATCH', patch));
      } catch (e) {
        if (prev) setItems((list) => list.map((it) => (it.id === itemId ? prev : it)));
        showToast('error', e instanceof Error ? e.message : 'Could not save');
      }
    },
    [base, track, showToast],
  );

  const saveMeta = useCallback(
    async (patch: MetaPatch) => {
      setMeta((m) => ({ ...m, ...patch, summary: patch.summary !== undefined ? patch.summary ?? '' : m.summary }));
      try {
        await track(apiCall(base, 'PATCH', patch));
      } catch (e) {
        showToast('error', e instanceof Error ? e.message : 'Could not save');
      }
    },
    [base, track, showToast],
  );

  const stats = useMemo(() => {
    const c = { RED: 0, YELLOW: 0, GREEN: 0, unrated: 0, cost: 0 };
    for (const it of items) {
      if (!it.severity) c.unrated++;
      else c[it.severity]++;
      if (it.severity === 'RED' || it.severity === 'YELLOW') c.cost += it.estimatedCost ?? 0;
    }
    return c;
  }, [items]);

  const grouped = useMemo(
    () =>
      CATEGORY_ORDER.map((cat) => ({ cat, items: items.filter((i) => i.category === cat) })).filter(
        (g) => g.items.length > 0,
      ),
    [items],
  );

  async function markRestGreen() {
    const ids = new Set(items.filter((i) => !i.severity).map((i) => i.id));
    if (ids.size === 0) return;
    setItems((list) => list.map((i) => (ids.has(i.id) ? { ...i, severity: 'GREEN' } : i)));
    try {
      await track(apiCall(base, 'PATCH', { markUnrated: 'GREEN' }));
    } catch (e) {
      setItems((list) => list.map((i) => (ids.has(i.id) ? { ...i, severity: null } : i)));
      showToast('error', e instanceof Error ? e.message : 'Could not save');
    }
  }

  async function complete() {
    if (stats.unrated > 0) {
      showToast('error', `Items left to rate: ${stats.unrated}`);
      document.querySelector('[data-unrated="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!meta.nextServiceDate && !meta.nextServiceMileage) {
      if (!window.confirm('No next service is set, so no service reminder will be created. Complete anyway?')) return;
    }
    setCompleting(true);
    // wait for comment/price saves triggered on blur
    (document.activeElement as HTMLElement | null)?.blur();
    await new Promise((r) => setTimeout(r, 50));
    await Promise.allSettled(Array.from(pending.current));
    try {
      await apiCall(`${base}/complete`, 'POST');
      setStatus('COMPLETED');
      setJustCompleted(true);
      setShareOpen(true);
      router.refresh();
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Could not complete the inspection');
    } finally {
      setCompleting(false);
    }
  }

  async function deleteDraft() {
    if (!window.confirm('Delete this draft inspection? Photos will be deleted too.')) return;
    try {
      await apiCall(base, 'DELETE');
      router.push('/dashboard');
      router.refresh();
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Something went wrong');
    }
  }

  const baseDate = new Date(initial.inspectionDate);
  const setNextDate = (months: number) => saveMeta({ nextServiceDate: toDateInput(addMonths(baseDate, months)) });
  const setNextMileage = (delta: number) => {
    if (meta.mileage == null) {
      showToast('error', 'Enter the current mileage first');
      return;
    }
    void saveMeta({ nextServiceMileage: meta.mileage + delta });
  };

  const total = items.length;
  const rated = total - stats.unrated;

  return (
    <div className="space-y-4 pb-28">
      <div>
        <Link href={`/dashboard/vehicles/${initial.vehicle.id}`} className="text-sm font-medium text-slate-500">
          ← Back to vehicle
        </Link>
      </div>

      {/* Header: vehicle and customer */}
      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Plate value={initial.vehicle.licensePlate} />
              <StatusBadge status={status} />
            </div>
            <h1 className="mt-2 text-lg font-bold leading-tight">{vehicleLabel(initial.vehicle)}</h1>
            <p className="mt-0.5 text-sm text-slate-600">
              {initial.client.name} ·{' '}
              <a href={`tel:${initial.client.phone}`} className="text-brand-600">
                {formatPhone(initial.client.phone)}
              </a>
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {formatDate(initial.inspectionDate)} · technician {initial.mechanicName}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Current mileage
          </label>
          <NumberField
            value={meta.mileage}
            disabled={readOnly}
            placeholder="e.g. 49,180"
            onCommit={(v) => saveMeta({ mileage: v })}
          />
        </div>

        {/* Progress + traffic light */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">
              Checked {rated} of {total}
            </span>
            <span className="flex items-center gap-3 text-sm font-semibold">
              <span className="flex items-center gap-1 text-red-700"><SeverityDot severity="RED" />{stats.RED}</span>
              <span className="flex items-center gap-1 text-amber-700"><SeverityDot severity="YELLOW" />{stats.YELLOW}</span>
              <span className="flex items-center gap-1 text-emerald-700"><SeverityDot severity="GREEN" />{stats.GREEN}</span>
            </span>
          </div>
          <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="bg-red-500 transition-all" style={{ width: `${(stats.RED / total) * 100}%` }} />
            <div className="bg-amber-400 transition-all" style={{ width: `${(stats.YELLOW / total) * 100}%` }} />
            <div className="bg-emerald-500 transition-all" style={{ width: `${(stats.GREEN / total) * 100}%` }} />
          </div>
        </div>
      </Card>

      {readOnly && (
        <div className="rounded-xl border border-brand-100 bg-brand-50 p-4 text-sm text-brand-900">
          This inspection is completed and locked. The customer sees it via the link.
          <button type="button" onClick={() => setShareOpen(true)} className="ml-1 font-semibold underline">
            Send link
          </button>
        </div>
      )}

      {/* Quick navigation between sections */}
      <nav className="sticky top-[104px] z-20 -mx-4 overflow-x-auto bg-slate-50/95 px-4 py-2 backdrop-blur">
        <div className="flex gap-2">
          {grouped.map((g) => {
            const issues = g.items.filter((i) => i.severity === 'RED' || i.severity === 'YELLOW').length;
            const left = g.items.filter((i) => !i.severity).length;
            return (
              <a
                key={g.cat}
                href={`#cat-${g.cat}`}
                className="flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm"
              >
                {categoryLabel(g.cat)}
                {left === 0 ? (
                  <span className={issues ? 'text-amber-600' : 'text-emerald-600'}>✓</span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-1.5 text-xs text-slate-500">{left}</span>
                )}
              </a>
            );
          })}
        </div>
      </nav>

      {grouped.map((g) => (
        <section key={g.cat} id={`cat-${g.cat}`} className="scroll-mt-40 space-y-2">
          <h2 className="px-1 pt-2 text-sm font-bold uppercase tracking-wide text-slate-500">{categoryLabel(g.cat)}</h2>
          {g.items.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              readOnly={readOnly}
              onPatch={(p) => patchItem(item.id, p)}
              onLocalUpdate={(p) =>
                setItems((list) => list.map((it) => (it.id === item.id ? { ...it, ...p } : it)))
              }
              onError={(m) => showToast('error', m)}
            />
          ))}
        </section>
      ))}

      {!readOnly && stats.unrated > 0 && (
        <button type="button" onClick={markRestGreen} className={`${buttonSecondary} w-full border-emerald-300 text-emerald-700`}>
          <SeverityDot severity="GREEN" /> Mark the rest OK ({stats.unrated})
        </button>
      )}

      {/* Next service */}
      <Card className="space-y-4 p-4">
        <h2 className="font-bold">Next service</h2>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Date</label>
          <input
            type="date"
            value={meta.nextServiceDate ?? ''}
            disabled={readOnly}
            onChange={(e) => saveMeta({ nextServiceDate: e.target.value || null })}
            className={inputClass}
          />
          {!readOnly && (
            <div className="mt-2 flex flex-wrap gap-2">
              {[
                ['+3 months', 3],
                ['+6 months', 6],
                ['+1 year', 12],
              ].map(([label, m]) => (
                <QuickChip key={label} onClick={() => setNextDate(m as number)}>
                  {label}
                </QuickChip>
              ))}
              {meta.nextServiceDate && <QuickChip onClick={() => saveMeta({ nextServiceDate: null })}>Clear</QuickChip>}
            </div>
          )}
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Mileage
          </label>
          <NumberField
            value={meta.nextServiceMileage}
            disabled={readOnly}
            placeholder="e.g. 54,180"
            onCommit={(v) => saveMeta({ nextServiceMileage: v })}
          />
          {!readOnly && (
            <div className="mt-2 flex flex-wrap gap-2">
              {[3000, 5000, 7500].map((d) => (
                <QuickChip key={d} onClick={() => setNextMileage(d)}>
                  +{formatNumber(d)} {DISTANCE_UNIT}
                </QuickChip>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Overall summary */}
      <Card className="p-4">
        <h2 className="mb-2 font-bold">Technician’s summary</h2>
        <TextField
          value={meta.summary}
          disabled={readOnly}
          rows={4}
          placeholder="Briefly for the customer: what is urgent, what can wait, what is fine"
          onCommit={(v) => saveMeta({ summary: v || null })}
        />
      </Card>

      {!readOnly && (
        <button type="button" onClick={deleteDraft} className="w-full py-2 text-sm font-medium text-red-600">
          Delete draft
        </button>
      )}

      {/* Bottom action bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1 text-sm">
            {stats.cost > 0 ? (
              <>
                <div className="text-xs text-slate-500">Recommended work</div>
                <div className="font-bold">{formatMoney(stats.cost)}</div>
              </>
            ) : (
              <div className="text-slate-500">
                {readOnly ? 'Inspection completed' : `Left to rate: ${stats.unrated}`}
              </div>
            )}
          </div>
          {readOnly ? (
            <button type="button" onClick={() => setShareOpen(true)} className={buttonPrimary}>
              🔗 Customer link
            </button>
          ) : (
            <button type="button" onClick={complete} disabled={completing} className={buttonPrimary}>
              {completing ? 'Saving…' : 'Complete inspection'}
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={cx(
            'fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg',
            toast.kind === 'error' ? 'bg-red-600' : 'bg-emerald-600',
          )}
        >
          {toast.text}
        </div>
      )}

      <ShareDialog
        open={shareOpen}
        onClose={() => {
          setShareOpen(false);
          setJustCompleted(false);
        }}
        justCompleted={justCompleted}
        inspectionId={initial.id}
        shareToken={initial.shareToken}
        clientName={initial.client.name}
        clientPhone={initial.client.phone}
        clientEmail={initial.client.email}
        vehicleText={`${vehicleLabel(initial.vehicle)}`}
        stationName={initial.stationName}
      />
    </div>
  );
}

/* ───────────── Checklist item ───────────── */

function ItemCard({
  item,
  readOnly,
  onPatch,
  onLocalUpdate,
  onError,
}: {
  item: EditorItem;
  readOnly: boolean;
  onPatch: (p: ItemPatch) => void;
  /** Local-only state update (already saved on the server, e.g. a photo) */
  onLocalUpdate: (p: ItemPatch) => void;
  onError: (msg: string) => void;
}) {
  const [manualOpen, setManualOpen] = useState(false);
  const isIssue = item.severity === 'RED' || item.severity === 'YELLOW';
  const expanded = isIssue || manualOpen || Boolean(item.comment) || Boolean(item.photoUrl);
  const meta = item.severity ? SEVERITY_META[item.severity] : null;

  return (
    <div
      data-unrated={!item.severity ? 'true' : undefined}
      className={cx('rounded-2xl border p-3 shadow-sm transition', meta ? meta.card : 'border-slate-200 bg-white')}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="pt-0.5 text-[15px] font-semibold leading-snug text-slate-900">{item.title}</h3>
        {!expanded && !readOnly && item.severity && (
          <button type="button" onClick={() => setManualOpen(true)} className="shrink-0 text-xs font-medium text-slate-500">
            + comment
          </button>
        )}
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-2" role="radiogroup" aria-label={`Rating: ${item.title}`}>
        {SEVERITIES.map((s) => {
          const active = item.severity === s;
          const m = SEVERITY_META[s];
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={readOnly}
              onClick={() => onPatch({ severity: active ? null : s })}
              className={cx(
                'flex h-12 items-center justify-center gap-1.5 rounded-xl text-sm font-bold ring-1 transition active:scale-95 disabled:active:scale-100',
                active ? m.activeButton : 'bg-white text-slate-600 ring-slate-200',
                readOnly && !active && 'opacity-40',
              )}
            >
              {!active && <SeverityDot severity={s} />}
              {s === 'GREEN' ? 'OK' : s === 'YELLOW' ? 'Soon' : 'Urgent'}
            </button>
          );
        })}
      </div>

      {expanded && (
        <div className="mt-3 space-y-2.5">
          <TextField
            value={item.comment ?? ''}
            disabled={readOnly}
            rows={2}
            placeholder={
              item.severity === 'RED'
                ? 'What is wrong and why it can’t wait'
                : item.severity === 'YELLOW'
                  ? 'What we recommend and by when'
                  : 'Comment for the customer'
            }
            onCommit={(v) => onPatch({ comment: v || null })}
          />
          {isIssue && (
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <NumberField
                  value={item.estimatedCost}
                  disabled={readOnly}
                  placeholder="Estimated price"
                  onCommit={(v) => onPatch({ estimatedCost: v })}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400">{CURRENCY_SYMBOL}</span>
              </div>
            </div>
          )}
          {(isIssue || item.photoUrl) && (
            <PhotoUpload
              itemId={item.id}
              photoUrl={item.photoUrl}
              disabled={readOnly}
              onUploaded={(url) => onLocalUpdate({ photoUrl: url })}
              onRemove={() => onPatch({ photoUrl: null })}
              onError={onError}
            />
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────── Fields that save on blur ───────────── */

function TextField({
  value,
  onCommit,
  disabled,
  placeholder,
  rows = 3,
}: {
  value: string;
  onCommit: (v: string) => void;
  disabled?: boolean;
  placeholder?: string;
  rows?: number;
}) {
  const [draft, setDraft] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    // the external value changed (e.g. a rollback) — sync it
    setLastValue(value);
    setDraft(value);
  }
  return (
    <textarea
      value={draft}
      disabled={disabled}
      rows={rows}
      maxLength={1000}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const v = draft.trim();
        if (v !== value.trim()) onCommit(v);
      }}
      className={cx(inputClass, 'resize-none py-2.5 text-[15px]')}
    />
  );
}

function NumberField({
  value,
  onCommit,
  disabled,
  placeholder,
}: {
  value: number | null;
  onCommit: (v: number | null) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const fmt = (v: number | null) => (v == null ? '' : String(v));
  const [draft, setDraft] = useState(fmt(value));
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(fmt(value));
  }
  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9 ]*"
      value={draft}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value.replace(/[^\d\s]/g, ''))}
      onBlur={() => {
        const v = parseIntOrNull(draft);
        if (v !== value) onCommit(v);
      }}
      className={inputClass}
    />
  );
}

function QuickChip({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-brand-100 bg-brand-50 px-3.5 py-2 text-sm font-semibold text-brand-700 active:bg-brand-100"
    >
      {children}
    </button>
  );
}

