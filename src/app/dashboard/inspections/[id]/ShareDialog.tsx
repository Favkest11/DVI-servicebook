'use client';

import { useEffect, useState } from 'react';
import { buttonPrimary, buttonSecondary, inputClass } from '@/components/ui';
import { phoneForWhatsApp } from '@/lib/format';

type Props = {
  open: boolean;
  onClose: () => void;
  inspectionId: string;
  shareToken: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string | null;
  vehicleText: string;
  stationName: string;
  justCompleted?: boolean;
};

export function ShareDialog(props: Props) {
  const { open, onClose, inspectionId, shareToken, clientName, clientPhone, clientEmail, vehicleText, stationName } =
    props;
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState(clientEmail ?? '');
  const [emailState, setEmailState] = useState<{ status: 'idle' | 'sending' | 'sent' | 'error'; msg?: string }>({
    status: 'idle',
  });

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const url = `${origin}/report/${shareToken}`;
  const text = `Hi ${clientName}! Here is the inspection report for your ${vehicleText} from ${stationName}, with photos and our technician’s recommendations.`;
  const waPhone = phoneForWhatsApp(clientPhone);
  const waHref = `https://wa.me/${waPhone}?text=${encodeURIComponent(`${text}\n${url}`)}`;
  const tgHref = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // fallback for plain http / older browsers
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function nativeShare() {
    try {
      await navigator.share({ title: 'Inspection report', text, url });
    } catch {
      /* user cancelled */
    }
  }

  async function sendEmail() {
    setEmailState({ status: 'sending' });
    try {
      const res = await fetch(`/api/inspections/${inspectionId}/share-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(email ? { email } : {}),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; recipient?: string };
      if (!res.ok) throw new Error(data.error ?? 'Could not send');
      setEmailState({ status: 'sent', msg: `Sent to ${data.recipient}` });
    } catch (e) {
      setEmailState({ status: 'error', msg: e instanceof Error ? e.message : 'Something went wrong' });
    }
  }

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200 sm:hidden" />
        {props.justCompleted && (
          <div className="mb-3 flex items-center gap-2 text-emerald-700">
            <span className="text-2xl">✅</span>
            <span className="font-semibold">Inspection completed, reminders scheduled</span>
          </div>
        )}
        <h2 className="text-lg font-bold">Send the report to the customer</h2>
        <p className="mt-1 text-sm text-slate-600">
          The link opens the report and service history without sign-up — view only.
        </p>

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-100 p-2 pl-3">
          <code className="min-w-0 flex-1 truncate text-sm text-slate-700">{url}</code>
          <button type="button" onClick={copy} className="shrink-0 rounded-lg bg-white px-3 py-2 text-sm font-semibold shadow-sm">
            {copied ? 'Copied ✓' : 'Copy'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <a href={waHref} target="_blank" rel="noopener noreferrer" className={`${buttonSecondary} border-emerald-200 text-emerald-700`}>
            WhatsApp
          </a>
          <a href={tgHref} target="_blank" rel="noopener noreferrer" className={`${buttonSecondary} border-sky-200 text-sky-700`}>
            Telegram
          </a>
        </div>
        {canNativeShare && (
          <button type="button" onClick={nativeShare} className={`${buttonSecondary} mt-2 w-full`}>
            Other apps…
          </button>
        )}

        <div className="mt-5 border-t border-slate-100 pt-4">
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Send by email</label>
          <div className="flex gap-2">
            <input
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@example.com"
              className={inputClass}
            />
            <button
              type="button"
              onClick={sendEmail}
              disabled={emailState.status === 'sending' || !email}
              className={`${buttonPrimary} shrink-0`}
            >
              {emailState.status === 'sending' ? '…' : 'Send'}
            </button>
          </div>
          {emailState.msg && (
            <p className={`mt-2 text-sm ${emailState.status === 'error' ? 'text-red-600' : 'text-emerald-700'}`}>
              {emailState.msg}
              {emailState.status === 'sent' && ' (dev: the email was printed to the server console)'}
            </p>
          )}
        </div>

        <div className="mt-5 flex gap-2">
          <a href={`/report/${shareToken}`} target="_blank" rel="noopener" className={`${buttonSecondary} flex-1`}>
            Open report
          </a>
          <button type="button" onClick={onClose} className={`${buttonSecondary} flex-1`}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
