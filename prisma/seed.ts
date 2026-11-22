/* eslint-disable no-console */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { INSPECTION_TEMPLATE, type Severity } from '../src/lib/constants';

const prisma = new PrismaClient();
const token = () => randomBytes(24).toString('base64url');
const APP_URL = (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

const DAY = 24 * 60 * 60 * 1000;
/** Date N days ago / ahead, at noon UTC */
function day(offset: number): Date {
  const d = new Date(Date.now() + offset * DAY);
  d.setUTCHours(12, 0, 0, 0);
  return d;
}

type Override = { severity: Severity; comment?: string; photoUrl?: string; estimatedCost?: number };

function buildItems(overrides: Record<string, Override>) {
  const titles = new Set(INSPECTION_TEMPLATE.map((t) => t.title));
  for (const key of Object.keys(overrides)) {
    if (!titles.has(key)) throw new Error(`Seed: template has no item "${key}"`);
  }
  return INSPECTION_TEMPLATE.map((t, i) => {
    const o = overrides[t.title];
    return {
      category: t.category,
      title: t.title,
      sortOrder: i,
      severity: o?.severity ?? 'GREEN',
      comment: o?.comment ?? null,
      photoUrl: o?.photoUrl ?? null,
      estimatedCost: o?.estimatedCost ?? null,
    };
  });
}

async function main() {
  console.log('🧹 Clearing database…');
  await prisma.outboundMessage.deleteMany();
  await prisma.reminder.deleteMany();
  await prisma.inspectionItem.deleteMany();
  await prisma.inspection.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.client.deleteMany();
  await prisma.user.deleteMany();
  await prisma.station.deleteMany();

  console.log('🏭 Creating shop and technician…');
  const station = await prisma.station.create({
    data: {
      name: 'AutoCare Pro',
      phone: '+14155550123',
      address: '1200 Market Street, San Francisco, CA 94102',
      subscriptionPlan: 'PRO',
    },
  });

  const master = await prisma.user.create({
    data: {
      stationId: station.id,
      email: 'master@autocare.com',
      passwordHash: await bcrypt.hash('admin123', 10),
      name: 'Mike Johnson',
      role: 'ADMIN',
    },
  });

  console.log('👥 Customers and vehicles…');
  const john = await prisma.client.create({
    data: { stationId: station.id, name: 'John Miller', phone: '+14155550147', email: 'john.miller@example.com' },
  });
  const emily = await prisma.client.create({
    data: { stationId: station.id, name: 'Emily Carter', phone: '+14155550198' },
  });

  const camry = await prisma.vehicle.create({
    data: {
      clientId: john.id,
      make: 'Toyota',
      model: 'Camry',
      year: 2019,
      licensePlate: '8ABC123',
      vin: '4T1B11HK5KU123456',
      accessToken: token(),
    },
  });
  const civic = await prisma.vehicle.create({
    data: {
      clientId: emily.id,
      make: 'Honda',
      model: 'Civic',
      year: 2021,
      licensePlate: '9XYZ456',
      accessToken: token(),
    },
  });

  console.log('🔧 Inspections (history for the Toyota Camry)…');
  // Inspection #1 — about 7 months ago
  const firstDate = day(-215);
  await prisma.inspection.create({
    data: {
      vehicleId: camry.id,
      stationId: station.id,
      mechanicId: master.id,
      status: 'COMPLETED',
      inspectionDate: firstDate,
      completedAt: firstDate,
      mileage: 42500,
      nextServiceDate: day(-30),
      nextServiceMileage: 47500,
      summary:
        'Vehicle is in good shape. Oil and filters changed. Front brake pads at about 30% — we recommend replacing them at the next service.',
      shareToken: token(),
      items: {
        create: buildItems({
          'Front brake pads': {
            severity: 'YELLOW',
            comment: 'About 30% pad material left (4 mm). Good for roughly 5,000–6,000 miles — plan to replace at the next service.',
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
        }),
      },
    },
  });

  // Inspection #2 — 3 days ago (current report with a Magic Link)
  const secondDate = day(-3);
  const latest = await prisma.inspection.create({
    data: {
      vehicleId: camry.id,
      stationId: station.id,
      mechanicId: master.id,
      status: 'COMPLETED',
      inspectionDate: secondDate,
      completedAt: secondDate,
      mileage: 49180,
      nextServiceDate: day(180),
      nextServiceMileage: 54180,
      summary:
        'Urgent: front brake pads are worn down to the metal and the rotors are scored — braking distance is longer and the car is not safe to drive as is. ' +
        'The other findings are not critical but should be addressed within 1–2 months. Engine, fluids and tires are in good condition.',
      shareToken: token(),
      items: {
        create: buildItems({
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
            comment: 'Left rear shock shows oil seepage — an early-stage leak. We recommend replacing the pair within 2 months.',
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
            comment: 'Battery is at 58% capacity. Cold starts may become a problem — we recommend replacing it before winter.',
            photoUrl: '/demo/battery.svg',
            estimatedCost: 230,
          },
          'Engine oil (level & condition)': {
            severity: 'GREEN',
            comment: 'Level is good, oil is clean.',
          },
          'Front tire tread': { severity: 'GREEN', comment: 'All-season tires, 7/32" tread.' },
        }),
      },
    },
  });

  console.log('⏰ Reminders…');
  // 1) Overdue PENDING — to test the "Check & send now" button
  await prisma.reminder.create({
    data: {
      vehicleId: civic.id,
      type: 'NEXT_SERVICE',
      dueDate: day(-2),
      channel: 'SMS',
      message:
        'Hi Emily Carter! Your 2021 Honda Civic (9XYZ456) is due for scheduled maintenance. ' +
        'Book your visit at AutoCare Pro: +1 (415) 555-0123.',
    },
  });
  // 2) Future — 14 days before the Camry's next service
  await prisma.reminder.create({
    data: {
      vehicleId: camry.id,
      inspectionId: latest.id,
      type: 'NEXT_SERVICE',
      dueDate: day(180 - 14),
      channel: 'EMAIL',
      message:
        'Hi John Miller! Your 2019 Toyota Camry (8ABC123) is due for scheduled maintenance ' +
        'or at 54,180 mi. Book your visit at AutoCare Pro: +1 (415) 555-0123.',
    },
  });

  const line = '═'.repeat(70);
  console.log(`\n${line}`);
  console.log('✅ Seed complete\n');
  console.log('👤 Technician login:   ' + `${APP_URL}/login`);
  console.log('   email:     master@autocare.com');
  console.log('   password:  admin123\n');
  console.log('🔗 Customer Magic Link (latest Toyota Camry inspection):');
  console.log(`   ${APP_URL}/report/${latest.shareToken}\n`);
  console.log('📘 Toyota Camry digital service history (all visits):');
  console.log(`   ${APP_URL}/report/${camry.accessToken}`);
  console.log(line + '\n');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
