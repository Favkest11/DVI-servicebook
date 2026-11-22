import Link from 'next/link';
import { requirePageSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { NavLinks } from './NavLinks';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePageSession();
  const station = await prisma.station.findUnique({
    where: { id: session.stationId },
    select: { name: true, subscriptionPlan: true },
  });

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/dashboard" className="min-w-0">
            <div className="truncate text-base font-bold text-slate-900">{station?.name ?? 'Shop'}</div>
            <div className="truncate text-xs text-slate-500">
              {session.name} · {session.role === 'ADMIN' ? 'admin' : 'technician'}
              {station?.subscriptionPlan === 'PRO' && (
                <span className="ml-1.5 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700">PRO</span>
              )}
            </div>
          </Link>
          <form action="/api/auth/logout" method="post">
            <button className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Sign out</button>
          </form>
        </div>
        <NavLinks />
      </header>
      <main className="mx-auto max-w-3xl px-4 py-5">{children}</main>
    </div>
  );
}
