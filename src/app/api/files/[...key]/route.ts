import { NextResponse } from 'next/server';
import { storage } from '@/lib/storage';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ key: string[] }> };

/**
 * Serves uploaded photos. Keys contain a random token (unguessable),
 * so photos are viewable from the report link without login — just like the report itself.
 */
export async function GET(_req: Request, ctx: Ctx) {
  const { key } = await ctx.params;
  const file = await storage.get(key.join('/'));
  if (!file) return new NextResponse('Not found', { status: 404 });

  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      'Content-Type': file.contentType,
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    },
  });
}
