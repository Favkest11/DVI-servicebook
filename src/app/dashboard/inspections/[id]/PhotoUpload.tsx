'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { compressImage } from '@/components/image';
import { MAX_UPLOAD_BYTES } from '@/lib/constants';

type Props = {
  itemId: string;
  photoUrl: string | null;
  disabled?: boolean;
  onUploaded: (url: string) => void;
  onRemove: () => void;
  onError: (msg: string) => void;
};

export function PhotoUpload({ itemId, photoUrl, disabled, onUploaded, onRemove, onError }: Props) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError('Only images can be uploaded');
      return;
    }

    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);
    setUploading(true);
    try {
      const blob = await compressImage(file);
      if (blob.size > MAX_UPLOAD_BYTES) throw new Error('Photo is larger than 5 MB');
      const fd = new FormData();
      fd.append('file', blob, 'photo.jpg');
      fd.append('itemId', itemId);
      const res = await fetch('/api/uploads', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as { photoUrl?: string; error?: string };
      if (!res.ok || !data.photoUrl) throw new Error(data.error ?? 'Photo upload failed');
      onUploaded(data.photoUrl);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setUploading(false);
      setPreview(null);
      URL.revokeObjectURL(localUrl);
    }
  }

  const shown = preview ?? photoUrl;

  return (
    <div>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFile}
      />
      <input ref={galleryRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFile} />

      {shown ? (
        <div className="relative inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={shown}
            alt="Defect photo"
            className="h-28 w-40 rounded-xl border border-slate-200 object-cover"
          />
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/40 text-xs font-semibold text-white">
              Uploading…
            </div>
          )}
          {!uploading && !disabled && (
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Retake
              </button>
              <button
                type="button"
                onClick={onRemove}
                className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600"
              >
                Remove
              </button>
            </div>
          )}
        </div>
      ) : (
        !disabled && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-3 py-3 text-sm font-semibold text-slate-700 active:bg-slate-50"
            >
              📷 Add photo
            </button>
            <button
              type="button"
              onClick={() => galleryRef.current?.click()}
              className="rounded-xl border-2 border-dashed border-slate-300 bg-white px-3 py-3 text-sm font-semibold text-slate-500 active:bg-slate-50"
              aria-label="Choose from gallery"
            >
              🖼️
            </button>
          </div>
        )
      )}
    </div>
  );
}
