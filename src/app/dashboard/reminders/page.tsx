import type { Metadata } from 'next';
import type { Prisma } from '@prisma/client';
import Link from 'next/link';
import { requirePageSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatDate, formatDateShort, formatPhone } from '@/lib/format';
import { Card, cx, Plate } from '@/components/ui';
import { RunRemindersButton } from './RunRemindersButton';

export const metadata: Metadata = { title: 'Reminders' };

export default async function RemindersPage() {
  const session = await requirePageSession();
  const now = new Date();
  const scope = { vehicle: { client: { stationId: session.stationId } } } satisfies Prisma.ReminderWhereInput;
  const include = {
    vehicle: { include: { client: { select: { name: true, phone: true, email: true } } } },
  } satisfies Prisma.ReminderInclude;

  const [pending, sent, messages] = await Promise.all([
    prisma.reminder.findMany({ where: { ...scope, status: 'PENDING' }, orderBy: { dueDate: 'asc' }, include }),
    prisma.reminder.findMany({ where: { ...scope, status: 'SENT' }, orderBy: { sentAt: 'desc' }, take: 30, include }),
    prisma.outboundMessage.findMany({
      where: { stationId: session.stationId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
  ]);

  type Row = (typeof pending)[number];

  const ReminderCard = ({ r }: { r: Row }) => {
    const overdue = r.status === 'PENDING' && r.dueDate <= now;
    return (
      <Card className={cx('p-4', overdue && 'border-amber-300')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cx(
                'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                r.type === 'NEXT_SERVICE' ? 'bg-brand-50 text-brand-700' : 'bg-amber-100 text-amber-900',
              )}
            >
              {r.type === 'NEXT_SERVICE' ? 'Scheduled service' : 'Postponed repair'}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
              {r.channel === 'EMAIL' ? '✉️ Email' : '💬 SMS'}
            </span>
          </div>
          <span className={cx('text-sm font-semibold', overdue ? 'text-amber-700' : 'text-slate-600')}>
            {r.status === 'SENT'
              ? `Sent ${formatDateShort(r.sentAt)}`
              : overdue
                ? `Ready to send (due ${formatDateShort(r.dueDate)})`
                : `Scheduled for ${formatDate(r.dueDate)}`}
          </span>
        </div>
        <Link href={`/dashboard/vehicles/${r.vehicleId}`} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <Plate value={r.vehicle.licensePlate} size="sm" />
          <span className="font-medium">{r.vehicle.client.name}</span>
          <span className="text-slate-500">
            {r.channel === 'EMAIL' && r.vehicle.client.email ? r.vehicle.client.email : formatPhone(r.vehicle.client.phone)}
          </span>
        </Link>
        <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{r.message}</p>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold">Customer reminders</h1>
          <p className="text-sm text-slate-600">
            Created automatically when an inspection is completed: scheduled service (14 days before) and postponed repairs (after 30 days).
          </p>
        </div>
        <RunRemindersButton />
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Scheduled ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <Card className="p-5 text-center text-sm text-slate-600">No scheduled reminders.</Card>
        ) : (
          <div className="space-y-2">
            {pending.map((r) => (
              <ReminderCard key={r.id} r={r} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Sent ({sent.length})
        </h2>
        {sent.length === 0 ? (
          <Card className="p-5 text-center text-sm text-slate-600">Nothing sent yet.</Card>
        ) : (
          <div className="space-y-2">
            {sent.map((r) => (
              <ReminderCard key={r.id} r={r} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Outbound message log</h2>
        {messages.length === 0 ? (
          <Card className="p-5 text-center text-sm text-slate-600">The log is empty.</Card>
        ) : (
          <Card className="divide-y divide-slate-100">
            {messages.map((m) => (
              <details key={m.id} className="group p-4">
                <summary className="flex cursor-pointer items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-semibold">{m.channel === 'EMAIL' ? '✉️' : '💬'} {m.recipient}</span>
                    {m.subject && <span className="text-slate-500"> — {m.subject}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-slate-500">{formatDateShort(m.createdAt)}</span>
                </summary>
                <pre className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 font-sans text-sm text-slate-700">
                  {m.body}
                </pre>
              </details>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
