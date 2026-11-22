import { NextResponse } from 'next/server';
import { errorResponse, HttpError } from '@/lib/api';
import { getSession } from '@/lib/auth';
import { processDueReminders } from '@/lib/reminders';
import { getBaseUrl } from '@/lib/urls';

/**
 * POST /api/cron/reminders
 *  - external scheduler (cron, Vercel Cron, etc.): header
 *    `Authorization: Bearer <CRON_SECRET>` — processes all shops;
 *  - the "Check & send now" button in the dashboard: by session,
 *    processes only the user's own shop.
 */
export async function POST(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    const auth = req.headers.get('authorization');
    const isCron = Boolean(secret) && auth === `Bearer ${secret}`;

    let stationId: string | undefined;
    if (!isCron) {
      const session = await getSession();
      if (!session) throw new HttpError(401, 'Authentication or CRON_SECRET required');
      stationId = session.stationId;
    }

    const result = await processDueReminders({ baseUrl: getBaseUrl(req), stationId });
    console.log(
      `[cron/reminders] ${isCron ? 'cron' : `station ${stationId}`}: found ${result.found}, sent ${result.sent}, failed ${result.failed}`,
    );
    return NextResponse.json(result);
  } catch (e) {
    return errorResponse(e);
  }
}
