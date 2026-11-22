// Works in both Edge (middleware) and Node — no dependency on next/headers or Prisma.
import { SignJWT, jwtVerify } from 'jose';
import { ROLES, type Role } from './constants';

export const SESSION_COOKIE = 'dvi_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export type SessionPayload = {
  userId: string;
  stationId: string;
  role: Role;
  name: string;
  email: string;
};

const DEV_FALLBACK_SECRET = 'dev-only-insecure-secret-please-set-JWT_SECRET';

function getKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET is not set or shorter than 32 characters');
    }
    return new TextEncoder().encode(DEV_FALLBACK_SECRET);
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(p: SessionPayload): Promise<string> {
  return new SignJWT({ stationId: p.stationId, role: p.role, name: p.name, email: p.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(p.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getKey());
}

export async function verifySession(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(), { algorithms: ['HS256'] });
    const { sub, stationId, role, name, email } = payload as Record<string, unknown>;
    if (
      typeof sub !== 'string' ||
      typeof stationId !== 'string' ||
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof role !== 'string' ||
      !(ROLES as readonly string[]).includes(role)
    ) {
      return null;
    }
    return { userId: sub, stationId, role: role as Role, name, email };
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  const secure =
    process.env.COOKIE_SECURE != null
      ? process.env.COOKIE_SECURE === 'true'
      : process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure,
    path: '/',
    maxAge: SESSION_MAX_AGE,
  };
}
