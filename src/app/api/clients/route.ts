import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { errorResponse, readJson, requireApiSession } from '@/lib/api';
import { createClientSchema } from '@/lib/validation';
import { generateToken } from '@/lib/tokens';

/** Create a customer together with their first vehicle */
export async function POST(req: Request) {
  try {
    const session = await requireApiSession();
    const { client, vehicle } = await readJson(req, createClientSchema);

    const duplicate = await prisma.vehicle.findFirst({
      where: { licensePlate: vehicle.licensePlate, client: { stationId: session.stationId } },
      select: { id: true, client: { select: { name: true } } },
    });
    if (duplicate) {
      return NextResponse.json(
        {
          error: `A vehicle with plate ${vehicle.licensePlate} already exists (owner: ${duplicate.client.name})`,
          vehicleId: duplicate.id,
        },
        { status: 409 },
      );
    }

    const created = await prisma.client.create({
      data: {
        stationId: session.stationId,
        name: client.name,
        phone: client.phone,
        email: client.email,
        vehicles: {
          create: {
            make: vehicle.make,
            model: vehicle.model,
            year: vehicle.year,
            licensePlate: vehicle.licensePlate,
            vin: vehicle.vin,
            accessToken: generateToken(),
          },
        },
      },
      include: { vehicles: { select: { id: true } } },
    });

    return NextResponse.json({ clientId: created.id, vehicleId: created.vehicles[0].id }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
