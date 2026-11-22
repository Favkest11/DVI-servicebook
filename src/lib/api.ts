import { NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { getSession } from './auth';
import type { SessionPayload } from './jwt';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Every staff API goes through this check (we do not rely on middleware). */
export async function requireApiSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new HttpError(401, 'Authentication required');
  return session;
}

export async function readJson<S extends z.ZodTypeAny>(req: Request, schema: S): Promise<z.infer<S>> {
  let data: unknown;
  try {
    data = await req.json();
  } catch {
    throw new HttpError(400, 'Invalid JSON in request body');
  }
  return schema.parse(data);
}

export function errorResponse(e: unknown): NextResponse {
  if (e instanceof HttpError) {
    return NextResponse.json({ error: e.message }, { status: e.status });
  }
  if (e instanceof ZodError) {
    const first = e.issues[0];
    return NextResponse.json(
      { error: first ? first.message : 'Validation error', issues: e.issues },
      { status: 400 },
    );
  }
  console.error('[api] unhandled error', e);
  return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
}
