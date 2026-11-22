'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { buttonPrimary } from '@/components/ui';

export function RunRemindersButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch('/api/cron/reminders', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as { sent?: number; found?: number; failed?: number; error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong');
      setResult(
        data.found
          ? `Sent: ${data.sent}${data.failed ? `, failed: ${data.failed}` : ''}. Message texts are in the server console.`
          : 'No reminders are due right now.',
      );
      router.refresh();
    } catch (e) {
      setResult(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" onClick={run} disabled={busy} className={`${buttonPrimary} w-full sm:w-auto`}>
        {busy ? 'Sending…' : '📨 Check & send now'}
      </button>
      {result && <p className="mt-2 text-sm text-slate-700">{result}</p>}
    </div>
  );
}
