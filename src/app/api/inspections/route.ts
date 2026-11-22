import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { errorResponse, HttpError, readJson, requireApiSession } from '@/lib/api';
import { createInspectionSchema } from '@/lib/validation';
import { generateToken } from '@/lib/tokens';
import { INSPECTION_TEMPLATE } from '@/lib/constants';

/** New draft inspection from the template. If the vehicle already has a draft, return it. */
export async function POST(req: Request) {
  try {
    const session = await requireApiSession();
    const { vehicleId, mileage } = await readJson(req, createInspectionSchema);

    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, client: { stationId: session.stationId } },
      select: { id: true },
    });
    if (!vehicle) throw new HttpError(404, 'Vehicle not found');

    const existingDraft = await prisma.inspection.findFirst({
      where: { vehicleId, stationId: session.stationId, status: 'DRAFT' },
      select: { id: true },
    });
    if (existingDraft) return NextResponse.json({ id: existingDraft.id, existing: true });

    const inspection = await prisma.inspection.create({
      data: {
        vehicleId,
        stationId: session.stationId,
        mechanicId: session.userId,
        mileage: mileage ?? null,
        shareToken: generateToken(),
        items: {
          create: INSPECTION_TEMPLATE.map((t, i) => ({
            category: t.category,
            title: t.title,
            sortOrder: i,
          })),
        },
      },
      select: { id: true },
    });

    return NextResponse.json({ id: inspection.id }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
