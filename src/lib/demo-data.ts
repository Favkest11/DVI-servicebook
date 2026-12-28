import type { Prisma } from '@prisma/client';
import { INSPECTION_TEMPLATE, type Severity } from './constants';
import { generateToken } from './tokens';

/**
 * Fictional sample data for the public demo. Every visitor who opens the demo
 * gets their own shop filled with this data (see /api/auth/demo).
 */

const DAY = 24 * 60 * 60 * 1000;
/** Date N days ago / ahead, at noon UTC */
function day(offset: number): Date {
  const d = new Date(Date.now() + offset * DAY);
  d.setUTCHours(12, 0, 0, 0);
  return d;
}

type Finding = { severity: Severity; comment?: string; photoUrl?: string; estimatedCost?: number };

/** Checklist rows: items without a finding are green, or unchecked for a draft. */
function buildItems(inspectionId: string, findings: Record<string, Finding>, uncheckedFrom = Infinity) {
  return INSPECTION_TEMPLATE.map((t, i) => {
    const f = findings[t.title];
    return {
      inspectionId,
      category: t.category,
      title: t.title,
      sortOrder: i,
      severity: f?.severity ?? (i >= uncheckedFrom ? null : 'GREEN'),
      comment: f?.comment ?? null,
      photoUrl: f?.photoUrl ?? null,
      estimatedCost: f?.estimatedCost ?? null,
    };
  });
}

export async function createDemoShop(tx: Prisma.TransactionClient) {
  const station = await tx.station.create({
    data: {
      name: 'AutoCare Pro',
      phone: '+14155550123',
      address: '1200 Market Street, San Francisco, CA 94102',
      subscriptionPlan: 'PRO',
      isDemo: true,
    },
  });

  const user = await tx.user.create({
    data: {
      stationId: station.id,
      email: `demo-${station.id}@example.com`,
      // Not a bcrypt hash, so nobody can sign in to a demo account with a password
      passwordHash: '!',
      name: 'Mike Johnson',
      role: 'ADMIN',
    },
  });

  async function addVehicle(
    client: { name: string; phone: string; email?: string },
    vehicle: { make: string; model: string; year: number; licensePlate: string; vin?: string },
  ) {
    const c = await tx.client.create({ data: { ...client, stationId: station.id } });
    return tx.vehicle.create({ data: { ...vehicle, clientId: c.id, accessToken: generateToken() } });
  }

  async function addInspection(
    vehicleId: string,
    daysAgo: number,
    data: { mileage: number; summary?: string; nextServiceDate?: Date; nextServiceMileage?: number; draft?: boolean },
    findings: Record<string, Finding>,
  ) {
    const { draft, ...rest } = data;
    const date = day(-daysAgo);
    const inspection = await tx.inspection.create({
      data: {
        ...rest,
        vehicleId,
        stationId: station.id,
        mechanicId: user.id,
        status: draft ? 'DRAFT' : 'COMPLETED',
        inspectionDate: date,
        completedAt: draft ? null : date,
        shareToken: generateToken(),
      },
    });
    await tx.inspectionItem.createMany({ data: buildItems(inspection.id, findings, draft ? 10 : undefined) });
    return inspection;
  }

  const camry = await addVehicle(
    { name: 'John Miller', phone: '+14155550147', email: 'john.miller@example.com' },
    { make: 'Toyota', model: 'Camry', year: 2019, licensePlate: '8ABC123', vin: '4T1B11HK5KU123456' },
  );
  const civic = await addVehicle(
    { name: 'Emily Carter', phone: '+14155550198' },
    { make: 'Honda', model: 'Civic', year: 2021, licensePlate: '9XYZ456' },
  );
  const golf = await addVehicle(
    { name: 'Daniel Novak', phone: '+14155550162', email: 'daniel.novak@example.com' },
    { make: 'Volkswagen', model: 'Golf', year: 2017, licensePlate: '7KLM208' },
  );

  await addInspection(
    camry.id,
    215,
    {
      mileage: 42500,
      nextServiceDate: day(-30),
      nextServiceMileage: 47500,
      summary:
        'Vehicle is in good shape. Oil and filters changed. Front brake pads at about 30% — we recommend replacing them at the next service.',
    },
    {
      'Front brake pads': {
        severity: 'YELLOW',
        comment:
          'About 30% pad material left (4 mm). Good for roughly 5,000–6,000 miles — plan to replace at the next service.',
        estimatedCost: 180,
      },
      'Wiper blades': {
        severity: 'YELLOW',
        comment: 'Rubber has hardened and leaves streaks. We recommend replacing before the rainy season.',
        estimatedCost: 45,
      },
      'Engine oil (level & condition)': {
        severity: 'GREEN',
        comment: 'Oil and oil filter replaced (0W-20, 4.8 qt).',
      },
    },
  );

  const report = await addInspection(
    camry.id,
    3,
    {
      mileage: 49180,
      nextServiceDate: day(180),
      nextServiceMileage: 54180,
      summary:
        'Urgent: front brake pads are worn down to the metal and the rotors are scored — braking distance is longer and the car is not safe to drive as is. ' +
        'The other findings are not critical but should be addressed within 1–2 months. Engine, fluids and tires are in good condition.',
    },
    {
      'Front brake pads': {
        severity: 'RED',
        comment:
          'Pads are almost completely worn (≈2 mm) and there is a metal-on-metal grinding noise. Replacement is needed — please don’t postpone.',
        photoUrl: '/demo/brake-pads.svg',
        estimatedCost: 180,
      },
      'Front rotors': {
        severity: 'RED',
        comment: 'Deep scoring from the worn pads, 1.5 mm lip on the edge. Replace together with the pads.',
        photoUrl: '/demo/brake-disc.svg',
        estimatedCost: 320,
      },
      'Rear shocks / struts': {
        severity: 'YELLOW',
        comment:
          'Left rear shock shows oil seepage — an early-stage leak. We recommend replacing the pair within 2 months.',
        photoUrl: '/demo/shock-leak.svg',
        estimatedCost: 540,
      },
      'CV boots': {
        severity: 'YELLOW',
        comment: 'Crack in the right outer CV boot. No grease loss yet, but dirt getting in will destroy the CV joint.',
        photoUrl: '/demo/cv-boot.svg',
        estimatedCost: 210,
      },
      Battery: {
        severity: 'YELLOW',
        comment:
          'Battery is at 58% capacity. Cold starts may become a problem — we recommend replacing it before winter.',
        photoUrl: '/demo/battery.svg',
        estimatedCost: 230,
      },
      'Engine oil (level & condition)': { severity: 'GREEN', comment: 'Level is good, oil is clean.' },
      'Front tire tread': { severity: 'GREEN', comment: 'All-season tires, 7/32" tread.' },
    },
  );

  await addInspection(
    civic.id,
    190,
    {
      mileage: 28300,
      nextServiceDate: day(-2),
      nextServiceMileage: 33300,
      summary: 'Everything is in order. Only the cabin-side wiper needs replacing soon.',
    },
    { 'Wiper blades': { severity: 'YELLOW', comment: 'Driver-side blade is splitting.', estimatedCost: 45 } },
  );

  // A half-finished checklist, so the visitor can try filling one in right away
  await addInspection(
    golf.id,
    0,
    { mileage: 71240, draft: true },
    {
      'Engine air filter': { severity: 'YELLOW', comment: 'Dirty, replace at this visit.', estimatedCost: 35 },
      'Front brake pads': { severity: 'GREEN', comment: '7 mm left.' },
    },
  );

  await tx.reminder.createMany({
    data: [
      {
        // Already due — to try the "Check & send now" button
        vehicleId: civic.id,
        type: 'NEXT_SERVICE',
        dueDate: day(-2),
        channel: 'SMS',
        message:
          'Hi Emily Carter! Your 2021 Honda Civic (9XYZ456) is due for scheduled maintenance. ' +
          'Book your visit at AutoCare Pro: +1 (415) 555-0123.',
      },
      {
        vehicleId: camry.id,
        inspectionId: report.id,
        type: 'NEXT_SERVICE',
        dueDate: day(180 - 14),
        channel: 'EMAIL',
        message:
          'Hi John Miller! Your 2019 Toyota Camry (8ABC123) is due for scheduled maintenance ' +
          'or at 54,180 mi. Book your visit at AutoCare Pro: +1 (415) 555-0123.',
      },
    ],
  });

  return { station, user, reportToken: report.shareToken };
}
