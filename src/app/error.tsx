'use client';

import Link from 'next/link';
import { buttonPrimary, buttonSecondary } from '@/components/ui';

/** Shown instead of a blank "Application error" page when a server request fails. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <h1 className="text-2xl font-bold">This page could not be loaded</h1>
      <p className="mt-2 max-w-sm text-slate-600">The server did not respond as expected. Try again in a moment.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button onClick={reset} className={buttonPrimary}>Try again</button>
        <Link href="/" className={buttonSecondary}>Home page</Link>
      </div>
    </main>
  );
}
