import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Shop sign-in' };

function safeNext(next: string | undefined): string {
  return next && next.startsWith('/dashboard') && !next.startsWith('//') ? next : '/dashboard';
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = safeNext(next);
  if (await getSession()) redirect(target);

  return (
    <main className="flex min-h-screen flex-col justify-center bg-gradient-to-b from-brand-900 to-brand-700 px-5 py-10">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-8 text-center text-white">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-2xl ring-1 ring-white/20">
            🚗
          </div>
          <h1 className="mt-4 text-2xl font-bold">Digital Inspection</h1>
          <p className="mt-1 text-sm text-white/70">Sign in for repair shop staff</p>
        </div>
        <div className="rounded-2xl bg-white p-6 shadow-xl">
          <LoginForm next={target} />
        </div>
        <form action="/api/auth/demo" method="post" className="mt-6 text-center text-sm text-white/80">
          <input type="hidden" name="lang" value="en" />
          No account?{' '}
          <button className="py-2 font-semibold text-white underline underline-offset-4">Open the demo</button>
        </form>
      </div>
    </main>
  );
}
