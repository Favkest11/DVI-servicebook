import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { errorResponse, HttpError, readJson, requireApiSession } from '@/lib/api';
import { shareEmailSchema } from '@/lib/validation';
import { sendMessage } from '@/lib/messaging';
import { getBaseUrl, reportUrl } from '@/lib/urls';
import { formatDate, formatPhone, formatPlate, vehicleLabel } from '@/lib/format';

type Ctx = { params: Promise<{ id: string }> };

/** Email the Magic Link to the customer (dev: console log + DB record) */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const session = await requireApiSession();
    const { id } = await ctx.params;
    const { email } = await readJson(req, shareEmailSchema);

    const inspection = await prisma.inspection.findFirst({
      where: { id, stationId: session.stationId },
      include: { station: true, vehicle: { include: { client: true } } },
    });
    if (!inspection) throw new HttpError(404, 'Inspection not found');
    if (inspection.status !== 'COMPLETED') throw new HttpError(409, 'Complete the inspection first');

    const client = inspection.vehicle.client;
    const recipient = email ?? client.email;
    if (!recipient) throw new HttpError(400, 'Customer has no email address');

    // Save the email if the customer didn't have one yet
    if (!client.email && email) {
      await prisma.client.update({ where: { id: client.id }, data: { email } });
    }

    const link = reportUrl(getBaseUrl(req), inspection.shareToken);
    const car = `${vehicleLabel(inspection.vehicle)}, ${formatPlate(inspection.vehicle.licensePlate)}`;
    const message = await sendMessage({
      stationId: session.stationId,
      channel: 'EMAIL',
      recipient,
      subject: `Inspection report for your ${car} — ${inspection.station.name}`,
      body:
        `Hi ${client.name},\n\n` +
        `We inspected your ${car} on ${formatDate(inspection.inspectionDate)}.\n` +
        `Here is the full report with photos and our technician’s recommendations:\n${link}\n\n` +
        `The same link also shows your vehicle’s service history.\n\n` +
        `${inspection.station.name}\n${formatPhone(inspection.station.phone)}\n${inspection.station.address}`,
      inspectionId: inspection.id,
    });

    return NextResponse.json({ ok: true, recipient, messageId: message.id });
  } catch (e) {
    return errorResponse(e);
  }
}
