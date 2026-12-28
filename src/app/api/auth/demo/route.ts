import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createDemoShop } from '@/lib/demo-data';
import { SESSION_COOKIE, sessionCookieOptions, signSession } from '@/lib/jwt';

const DEMO_LIFETIME_MS = 24 * 60 * 60 * 1000;
/** Hard cap, so repeated clicks or bots cannot fill up the database */
const MAX_DEMO_SHOPS = 200;

/** Deletes expired demo shops, and the oldest ones above the cap. Related rows are removed by cascade. */
async function removeOldDemoShops() {
  const overflow = await prisma.station.findMany({
    where: { isDemo: true },
    orderBy: { createdAt: 'desc' },
    skip: MAX_DEMO_SHOPS - 1,
    select: { id: true },
  });
  // Inspection.mechanicId is RESTRICT, so inspections go before the shop (and its users)
  const where = {
    isDemo: true,
    OR: [
      { createdAt: { lt: new Date(Date.now() - DEMO_LIFETIME_MS) } },
      { id: { in: overflow.map((s) => s.id) } },
    ],
  };
  await prisma.$transaction([
    prisma.inspection.deleteMany({ where: { station: where } }),
    prisma.station.deleteMany({ where }),
  ]);
}

/**
 * "Open demo": creates a private sandbox shop for this visitor and signs them in.
 * Visitors never share data, so one person cannot spoil the demo for another.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const view = form?.get('view');
  const lang = form?.get('lang') === 'en' ? 'en' : 'pl';

  try {
    await removeOldDemoShops();
    const { station, user, reportToken } = await prisma.$transaction((tx) => createDemoShop(tx), { timeout: 20_000 });

    const path = view === 'report' ? `/report/${reportToken}` : '/dashboard';
    const res = NextResponse.redirect(new URL(path, req.url), 303);
    const token = await signSession({
      userId: user.id,
      stationId: station.id,
      role: 'ADMIN',
      name: user.name,
      email: user.email,
    });
    res.cookies.set(SESSION_COOKIE, token, { ...sessionCookieOptions(), maxAge: DEMO_LIFETIME_MS / 1000 });
    return res;
  } catch (e) {
    console.error('[demo] could not create a demo shop', e);
    return NextResponse.redirect(new URL(`/?lang=${lang}&demo=error`, req.url), 303);
  }
}
