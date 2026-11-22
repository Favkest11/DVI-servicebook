'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { buttonPrimary, Card, cx, inputClass, Plate } from '@/components/ui';
import { formatPhone } from '@/lib/format';

type FoundVehicle = {
  id: string;
  make: string;
  model: string;
  year: number | null;
  licensePlate: string;
  client: { id: string; name: string; phone: string };
};

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw Object.assign(new Error(data.error ?? `Error ${res.status}`), { data, status: res.status });
  return data;
}

export function NewInspectionForm() {
  const router = useRouter();
  const [tab, setTab] = useState<'existing' | 'new'>('existing');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // search
  const [q, setQ] = useState('');
  const [found, setFound] = useState<FoundVehicle[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setFound([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/vehicles?q=${encodeURIComponent(query)}`, { signal: ctrl.signal });
        const data = (await res.json()) as { vehicles?: FoundVehicle[] };
        setFound(data.vehicles ?? []);
      } catch {
        /* aborted */
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  // new customer
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    make: '',
    model: '',
    year: '',
    licensePlate: '',
    vin: '',
    mileage: '',
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function startInspection(vehicleId: string, mileage?: number | null) {
    const res = await postJson<{ id: string }>('/api/inspections', { vehicleId, mileage: mileage ?? null });
    router.push(`/dashboard/inspections/${res.id}`);
  }

  async function onPickVehicle(id: string) {
    setError(null);
    setBusy(true);
    try {
      await startInspection(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      setBusy(false);
    }
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const year = form.year ? Number(form.year) : null;
      const mileage = form.mileage ? Number(form.mileage.replace(/\s/g, '')) : null;
      let vehicleId: string;
      try {
        const res = await postJson<{ vehicleId: string }>('/api/clients', {
          client: { name: form.name, phone: form.phone, email: form.email || null },
          vehicle: {
            make: form.make,
            model: form.model,
            year,
            licensePlate: form.licensePlate,
            vin: form.vin || null,
          },
        });
        vehicleId = res.vehicleId;
      } catch (err) {
        const e2 = err as Error & { status?: number; data?: { vehicleId?: string } };
        // the vehicle already exists — offer to start an inspection for it
        if (e2.status === 409 && e2.data?.vehicleId) {
          if (!window.confirm(`${e2.message}. Start an inspection for this vehicle?`)) {
            setBusy(false);
            return;
          }
          vehicleId = e2.data.vehicleId;
        } else {
          throw err;
        }
      }
      await startInspection(vehicleId, mileage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 rounded-xl bg-slate-200/70 p-1">
        {(
          [
            ['existing', 'Existing'],
            ['new', 'New customer'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cx(
              'rounded-lg py-2.5 text-sm font-semibold transition',
              tab === key ? 'bg-white text-slate-900 shadow' : 'text-slate-600',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {tab === 'existing' ? (
        <div className="space-y-3">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Plate, name or phone"
            className={inputClass}
            autoComplete="off"
          />
          {searching && <p className="text-sm text-slate-500">Searching…</p>}
          {!searching && q.trim().length >= 2 && found.length === 0 && (
            <Card className="p-4 text-sm text-slate-600">
              Not found.{' '}
              <button type="button" className="font-semibold text-brand-600" onClick={() => setTab('new')}>
                Add a new customer
              </button>
            </Card>
          )}
          <ul className="space-y-2">
            {found.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onPickVehicle(v.id)}
                  className="w-full text-left disabled:opacity-60"
                >
                  <Card className="flex items-center justify-between p-4 transition hover:border-brand-500">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Plate value={v.licensePlate} />
                        <span className="font-semibold">
                          {v.make} {v.model}
                        </span>
                      </div>
                      <div className="mt-1 text-sm text-slate-600">
                        {v.client.name} · {formatPhone(v.client.phone)}
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-brand-600">Inspect →</span>
                  </Card>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <form onSubmit={onCreate} className="space-y-5">
          <Card className="space-y-3 p-4">
            <h2 className="font-semibold">Customer</h2>
            <input required value={form.name} onChange={set('name')} placeholder="Name *" className={inputClass} autoComplete="off" />
            <input
              required
              type="tel"
              inputMode="tel"
              value={form.phone}
              onChange={set('phone')}
              placeholder="Phone * (415) 555-0123"
              className={inputClass}
            />
            <input
              type="email"
              inputMode="email"
              value={form.email}
              onChange={set('email')}
              placeholder="Email (for reports and reminders)"
              className={inputClass}
            />
          </Card>
          <Card className="space-y-3 p-4">
            <h2 className="font-semibold">Vehicle</h2>
            <div className="grid grid-cols-2 gap-3">
              <input required value={form.make} onChange={set('make')} placeholder="Make *" className={inputClass} />
              <input required value={form.model} onChange={set('model')} placeholder="Model *" className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={form.licensePlate}
                onChange={set('licensePlate')}
                placeholder="License plate *"
                className={`${inputClass} uppercase`}
                autoCapitalize="characters"
              />
              <input
                type="number"
                inputMode="numeric"
                value={form.year}
                onChange={set('year')}
                placeholder="Year"
                className={inputClass}
              />
            </div>
            <input
              value={form.vin}
              onChange={set('vin')}
              placeholder="VIN (optional)"
              maxLength={17}
              className={`${inputClass} uppercase`}
              autoCapitalize="characters"
            />
            <input
              type="number"
              inputMode="numeric"
              value={form.mileage}
              onChange={set('mileage')}
              placeholder="Current mileage"
              className={inputClass}
            />
          </Card>
          <button type="submit" disabled={busy} className={`${buttonPrimary} w-full`}>
            {busy ? 'Creating…' : 'Create & start inspection'}
          </button>
        </form>
      )}
    </div>
  );
}
