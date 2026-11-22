import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { errorResponse, HttpError, requireApiSession } from '@/lib/api';
import { scheduleRemindersForInspection } from '@/lib/reminders';
import { getBaseUrl, reportUrl } from '@/lib/urls';
import { plural } from '@/lib/format';

type Ctx = { params: Promise<{ id: string }> };

/** Complete the inspection: lock the report, create reminders, return the Magic Link */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const session = await requireApiSession();
    const { id } = await ctx.params;

    const inspection = await prisma.inspection.findFirst({
      where: { id, stationId: session.stationId },
      select: {
        id: true,
        status: true,
        shareToken: true,
        items: { select: { severity: true } },
      },
    });
    if (!inspection) throw new HttpError(404, 'Inspection not found');
    if (inspection.status !== 'DRAFT') throw new HttpError(409, 'Inspection is already completed');

    const unrated = inspection.items.filter((i) => !i.severity).length;
    if (unrated > 0) {
      throw new HttpError(
        400,
        `${unrated} ${plural(unrated, 'item')} not rated yet. Rate them or tap “Mark the rest OK”.`,
      );
    }

    const reminders = await prisma.$transaction(async (tx) => {
      // the status=DRAFT condition protects against double completion
      const res = await tx.inspection.updateMany({
        where: { id, status: 'DRAFT' },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
      if (res.count === 0) throw new HttpError(409, 'Inspection is already completed');
      return scheduleRemindersForInspection(tx, id);
    });

    return NextResponse.json({
      ok: true,
      shareToken: inspection.shareToken,
      reportUrl: reportUrl(getBaseUrl(req), inspection.shareToken),
      reminders,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
