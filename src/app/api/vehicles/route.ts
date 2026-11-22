import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { errorResponse, HttpError, readJson, requireApiSession } from '@/lib/api';
import { createVehicleSchema } from '@/lib/validation';
import { generateToken } from '@/lib/tokens';
import { searchVehicles } from '@/lib/search';

/** Search the shop's vehicles: GET /api/vehicles?q=8ABC */
export async function GET(req: NextRequest) {
  try {
    const session = await requireApiSession();
    const q = req.nextUrl.searchParams.get('q') ?? '';
    const vehicles = await searchVehicles(session.stationId, q, 20);
    return NextResponse.json({
      vehicles: vehicles.map((v) => ({
        id: v.id,
        make: v.make,
        model: v.model,
        year: v.year,
        licensePlate: v.licensePlate,
        client: { id: v.client.id, name: v.client.name, phone: v.client.phone },
        lastInspection: v.inspections[0] ?? null,
      })),
    });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Add a vehicle to an existing customer */
export async function POST(req: Request) {
  try {
    const session = await requireApiSession();
    const data = await readJson(req, createVehicleSchema);

    const client = await prisma.client.findFirst({
      where: { id: data.clientId, stationId: session.stationId },
      select: { id: true },
    });
    if (!client) throw new HttpError(404, 'Customer not found');

    const vehicle = await prisma.vehicle.create({
      data: {
        clientId: client.id,
        make: data.make,
        model: data.model,
        year: data.year,
        licensePlate: data.licensePlate,
        vin: data.vin,
        accessToken: generateToken(),
      },
      select: { id: true },
    });
    return NextResponse.json({ vehicleId: vehicle.id }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
