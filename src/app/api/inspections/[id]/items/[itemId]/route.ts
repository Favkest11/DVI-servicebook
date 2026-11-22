import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { errorResponse, HttpError, readJson, requireApiSession } from '@/lib/api';
import { updateItemSchema } from '@/lib/validation';
import { storage } from '@/lib/storage';

type Ctx = { params: Promise<{ id: string; itemId: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const session = await requireApiSession();
    const { id, itemId } = await ctx.params;
    const body = await readJson(req, updateItemSchema);

    // Look up the item only within an inspection of the user's own shop
    const item = await prisma.inspectionItem.findFirst({
      where: { id: itemId, inspectionId: id, inspection: { stationId: session.stationId } },
      select: { id: true, photoUrl: true, inspection: { select: { status: true } } },
    });
    if (!item) throw new HttpError(404, 'Inspection item not found');
    if (item.inspection.status !== 'DRAFT') throw new HttpError(409, 'A completed inspection cannot be changed');

    const data: Prisma.InspectionItemUpdateInput = {};
    if (body.severity !== undefined) data.severity = body.severity;
    if (body.comment !== undefined) data.comment = body.comment?.trim() || null;
    if (body.estimatedCost !== undefined) data.estimatedCost = body.estimatedCost;
    if (body.photoUrl === null) data.photoUrl = null;

    const updated = await prisma.inspectionItem.update({ where: { id: itemId }, data });

    if (body.photoUrl === null && item.photoUrl) {
      const key = storage.keyFromUrl(item.photoUrl);
      if (key) await storage.remove(key);
    }

    return NextResponse.json({ item: updated });
  } catch (e) {
    return errorResponse(e);
  }
}
