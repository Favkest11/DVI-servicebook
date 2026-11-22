import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { errorResponse, HttpError, readJson, requireApiSession } from '@/lib/api';
import { updateInspectionSchema } from '@/lib/validation';
import { fromDateInput } from '@/lib/format';
import { storage } from '@/lib/storage';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const session = await requireApiSession();
    const { id } = await ctx.params;
    const inspection = await prisma.inspection.findFirst({
      where: { id, stationId: session.stationId },
      include: {
        items: { orderBy: { sortOrder: 'asc' } },
        vehicle: { include: { client: true } },
        mechanic: { select: { id: true, name: true } },
      },
    });
    if (!inspection) throw new HttpError(404, 'Inspection not found');
    return NextResponse.json({ inspection });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const session = await requireApiSession();
    const { id } = await ctx.params;
    const body = await readJson(req, updateInspectionSchema);

    const inspection = await prisma.inspection.findFirst({
      where: { id, stationId: session.stationId },
      select: { id: true, status: true },
    });
    if (!inspection) throw new HttpError(404, 'Inspection not found');
    if (inspection.status !== 'DRAFT') throw new HttpError(409, 'A completed inspection cannot be changed');

    const data: Prisma.InspectionUpdateInput = {};
    if (body.mileage !== undefined) data.mileage = body.mileage;
    if (body.nextServiceMileage !== undefined) data.nextServiceMileage = body.nextServiceMileage;
    if (body.nextServiceDate !== undefined) {
      data.nextServiceDate = body.nextServiceDate ? fromDateInput(body.nextServiceDate) : null;
    }
    if (body.summary !== undefined) data.summary = body.summary?.trim() || null;

    await prisma.$transaction(async (tx) => {
      if (Object.keys(data).length > 0) {
        await tx.inspection.update({ where: { id }, data });
      }
      if (body.markUnrated) {
        await tx.inspectionItem.updateMany({
          where: { inspectionId: id, severity: null },
          data: { severity: body.markUnrated },
        });
      }
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Delete a draft inspection (together with uploaded photos) */
export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const session = await requireApiSession();
    const { id } = await ctx.params;
    const inspection = await prisma.inspection.findFirst({
      where: { id, stationId: session.stationId },
      select: { id: true, status: true, items: { select: { photoUrl: true } } },
    });
    if (!inspection) throw new HttpError(404, 'Inspection not found');
    if (inspection.status !== 'DRAFT') throw new HttpError(409, 'Only drafts can be deleted');

    await prisma.inspection.delete({ where: { id } });
    for (const item of inspection.items) {
      const key = item.photoUrl ? storage.keyFromUrl(item.photoUrl) : null;
      if (key) await storage.remove(key);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
