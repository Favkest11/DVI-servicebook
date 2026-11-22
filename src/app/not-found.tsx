import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="text-5xl">🔍</div>
      <h1 className="mt-4 text-xl font-bold">Page not found</h1>
      <p className="mt-2 text-slate-600">
        The link may be outdated or copied incompletely. If this is a report link, ask the repair shop
        to send it again.
      </p>
      <Link href="/" className="mt-6 text-sm font-semibold text-brand-600">
        Go to home page
      </Link>
    </main>
  );
}
