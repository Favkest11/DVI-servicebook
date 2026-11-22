import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { sendMessage } from './messaging';
import { reportUrl } from './urls';
import {
  DEFERRED_REPAIR_DELAY_DAYS,
  NEXT_SERVICE_LEAD_DAYS,
  type Channel,
} from './constants';
import { addDays, formatDate, formatMileage, formatMoney, formatPhone, formatPlate, vehicleLabel } from './format';

/**
 * Called inside a transaction when an inspection is completed.
 * 1) Scheduled service — 14 days before nextServiceDate (immediately if that's already close).
 * 2) Deferred repair — if there are yellow/red items, 30 days from now.
 * Unsent (PENDING) reminders for this vehicle from earlier inspections are deleted:
 * the new inspection is the current source of truth.
 */
export async function scheduleRemindersForInspection(
  tx: Prisma.TransactionClient,
  inspectionId: string,
  now: Date = new Date(),
) {
  const insp = await tx.inspection.findUniqueOrThrow({
    where: { id: inspectionId },
    include: {
      items: true,
      station: true,
      vehicle: { include: { client: true } },
    },
  });

  const client = insp.vehicle.client;
  const channel: Channel = client.email ? 'EMAIL' : 'SMS';
  const car = `${vehicleLabel(insp.vehicle)} (${formatPlate(insp.vehicle.licensePlate)})`;
  const shopPhone = formatPhone(insp.station.phone);

  await tx.reminder.deleteMany({
    where: { vehicleId: insp.vehicleId, status: 'PENDING' },
  });

  const created: { type: string; dueDate: Date }[] = [];

  if (insp.nextServiceDate) {
    const lead = addDays(insp.nextServiceDate, -NEXT_SERVICE_LEAD_DAYS);
    const dueDate = lead > now ? lead : now;
    const mileagePart = insp.nextServiceMileage ? ` or at ${formatMileage(insp.nextServiceMileage)}` : '';
    const message =
      `Hi ${client.name}! Your ${car} is due for scheduled maintenance on ` +
      `${formatDate(insp.nextServiceDate)}${mileagePart}. ` +
      `Book your visit at ${insp.station.name}: ${shopPhone}.`;
    const r = await tx.reminder.create({
      data: { vehicleId: insp.vehicleId, inspectionId: insp.id, type: 'NEXT_SERVICE', dueDate, message, channel },
    });
    created.push({ type: r.type, dueDate: r.dueDate });
  }

  const issues = insp.items.filter((i) => i.severity === 'RED' || i.severity === 'YELLOW');
  if (issues.length > 0) {
    const red = issues.filter((i) => i.severity === 'RED');
    const listed = [...red, ...issues.filter((i) => i.severity === 'YELLOW')]
      .slice(0, 5)
      .map((i) => `• ${i.title}${i.severity === 'RED' ? ' (urgent)' : ''}`)
      .join('\n');
    const more = issues.length > 5 ? `\n…and ${issues.length - 5} more` : '';
    const total = issues.reduce((s, i) => s + (i.estimatedCost ?? 0), 0);
    const message =
      `Hi ${client.name}! During the inspection on ${formatDate(insp.inspectionDate)}, ` +
      `we found work on your ${car} that you chose to postpone:\n${listed}${more}\n` +
      (total > 0 ? `Estimated cost: ${formatMoney(total)}.\n` : '') +
      `We recommend not putting it off — book at ${insp.station.name}: ${shopPhone}.`;
    const r = await tx.reminder.create({
      data: {
        vehicleId: insp.vehicleId,
        inspectionId: insp.id,
        type: 'DEFERRED_REPAIR',
        dueDate: addDays(now, DEFERRED_REPAIR_DELAY_DAYS),
        message,
        channel,
      },
    });
    created.push({ type: r.type, dueDate: r.dueDate });
  }

  return created;
}

/**
 * Finds PENDING reminders whose due date has arrived, "sends" them
 * (console log + OutboundMessage) and marks them SENT. Safe to run concurrently:
 * each reminder is atomically claimed first.
 */
export async function processDueReminders(opts: { baseUrl: string; stationId?: string; now?: Date }) {
  const now = opts.now ?? new Date();

  const due = await prisma.reminder.findMany({
    where: {
      status: 'PENDING',
      dueDate: { lte: now },
      ...(opts.stationId ? { vehicle: { client: { stationId: opts.stationId } } } : {}),
    },
    include: {
      vehicle: { include: { client: true } },
      inspection: { select: { shareToken: true, status: true } },
    },
    orderBy: { dueDate: 'asc' },
    take: 500,
  });

  const results: { id: string; ok: boolean; channel?: string; recipient?: string; error?: string }[] = [];

  for (const r of due) {
    const claim = await prisma.reminder.updateMany({
      where: { id: r.id, status: 'PENDING' },
      data: { status: 'SENT', sentAt: now },
    });
    if (claim.count === 0) continue; // already handled by another process

    const client = r.vehicle.client;
    const channel: Channel = r.channel === 'EMAIL' && client.email ? 'EMAIL' : 'SMS';
    const recipient = channel === 'EMAIL' && client.email ? client.email : client.phone;
    const token =
      r.inspection && r.inspection.status === 'COMPLETED' ? r.inspection.shareToken : r.vehicle.accessToken;
    const link = reportUrl(opts.baseUrl, token);

    try {
      await sendMessage({
        stationId: client.stationId,
        channel,
        recipient,
        subject: r.type === 'NEXT_SERVICE' ? 'Scheduled maintenance reminder' : 'Postponed repair reminder',
        body: `${r.message}\n\nService history and report: ${link}`,
        inspectionId: r.inspectionId,
        reminderId: r.id,
      });
      results.push({ id: r.id, ok: true, channel, recipient });
    } catch (e) {
      // revert so it is retried on the next run
      await prisma.reminder.update({ where: { id: r.id }, data: { status: 'PENDING', sentAt: null } });
      results.push({ id: r.id, ok: false, error: e instanceof Error ? e.message : String(e) });
    }
  }

  return {
    checkedAt: now.toISOString(),
    found: due.length,
    sent: results.filter((x) => x.ok).length,
    failed: results.filter((x) => !x.ok).length,
    results,
  };
}
