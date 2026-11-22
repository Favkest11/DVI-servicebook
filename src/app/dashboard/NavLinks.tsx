'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cx } from '@/components/ui';

const LINKS = [
  { href: '/dashboard', label: 'Inspections', match: (p: string) => p === '/dashboard' || p.startsWith('/dashboard/inspections') || p.startsWith('/dashboard/vehicles') },
  { href: '/dashboard/reminders', label: 'Reminders', match: (p: string) => p.startsWith('/dashboard/reminders') },
];

export function NavLinks() {
  const pathname = usePathname() ?? '';
  return (
    <nav className="mx-auto flex max-w-3xl gap-1 px-2">
      {LINKS.map((l) => {
        const active = l.match(pathname);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={cx(
              'border-b-2 px-3 pb-2.5 pt-1 text-sm font-semibold transition',
              active ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
