import type { Metadata } from 'next';
import Link from 'next/link';
import { NewInspectionForm } from './NewInspectionForm';

export const metadata: Metadata = { title: 'New inspection' };

export default function NewInspectionPage() {
  return (
    <div className="space-y-4">
      <div>
        <Link href="/dashboard" className="text-sm font-medium text-slate-500">
          ← Back
        </Link>
        <h1 className="mt-1 text-xl font-bold">New inspection</h1>
        <p className="text-sm text-slate-600">Find the customer's vehicle or add a new one.</p>
      </div>
      <NewInspectionForm />
    </div>
  );
}
