import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { errorResponse, HttpError, readJson } from '@/lib/api';
import { loginSchema } from '@/lib/validation';
import { SESSION_COOKIE, sessionCookieOptions, signSession } from '@/lib/jwt';
import type { Role } from '@/lib/constants';

// Dummy hash: we compare even for unknown emails so the response time
// doesn't reveal whether the address is registered.
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy-password', 10);

export async function POST(req: Request) {
  try {
    const { email, password } = await readJson(req, loginSchema);
    const user = await prisma.user.findUnique({ where: { email } });
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new HttpError(401, 'Invalid email or password');

    const token = await signSession({
      userId: user.id,
      stationId: user.stationId,
      role: user.role as Role,
      name: user.name,
      email: user.email,
    });

    const res = NextResponse.json({ ok: true, user: { name: user.name, role: user.role } });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
