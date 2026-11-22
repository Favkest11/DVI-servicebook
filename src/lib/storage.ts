import { promises as fs } from 'fs';
import path from 'path';

/**
 * File storage abstraction. Currently the local disk; files are served
 * via /api/files/<key>. For S3 / Supabase Storage, implement
 * this interface (put -> return a public/signed URL) and swap `storage`.
 *
 * Why not public/uploads: `next start` only serves files that were in
 * public at build time — photos uploaded later would not be reachable.
 */
export interface StorageDriver {
  /** Stores the file and returns a URL for display */
  put(key: string, data: Buffer, contentType: string): Promise<string>;
  get(key: string): Promise<{ data: Buffer; contentType: string } | null>;
  remove(key: string): Promise<void>;
  /** Key for a URL if the file belongs to this storage (otherwise null — e.g. demo photos) */
  keyFromUrl(url: string): string | null;
}

const KEY_RE = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*\.(jpg|png|webp)$/;
const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

class LocalDiskStorage implements StorageDriver {
  private readonly root: string;
  private readonly prefix = '/api/files/';

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  private resolve(key: string): string | null {
    if (!KEY_RE.test(key)) return null;
    const full = path.resolve(this.root, key);
    // path traversal protection
    if (!full.startsWith(this.root + path.sep)) return null;
    return full;
  }

  async put(key: string, data: Buffer): Promise<string> {
    const full = this.resolve(key);
    if (!full) throw new Error(`Invalid file key: ${key}`);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
    return this.prefix + key;
  }

  async get(key: string) {
    const full = this.resolve(key);
    if (!full) return null;
    try {
      const data = await fs.readFile(full);
      const ext = key.slice(key.lastIndexOf('.') + 1);
      return { data, contentType: CONTENT_TYPES[ext] ?? 'application/octet-stream' };
    } catch {
      return null;
    }
  }

  async remove(key: string) {
    const full = this.resolve(key);
    if (!full) return;
    await fs.unlink(full).catch(() => undefined);
  }

  keyFromUrl(url: string): string | null {
    return url.startsWith(this.prefix) ? url.slice(this.prefix.length) : null;
  }
}

export const storage: StorageDriver = new LocalDiskStorage(
  process.env.UPLOAD_DIR ?? path.join(process.cwd(), 'uploads'),
);

/** Detect the image type by signature (don't trust the browser's MIME type). */
export function detectImage(buf: Buffer): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}
