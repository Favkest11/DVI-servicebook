import { prisma } from './prisma';

/**
 * File storage abstraction. Photos are kept in PostgreSQL and served via
 * /api/files/<key>. Serverless hosting has no persistent disk, and photos are
 * downscaled in the browser first, so the database is enough for a small shop.
 * To move to S3 / Supabase Storage, implement this interface and swap `storage`.
 */
export interface StorageDriver {
  /** Stores the file and returns a URL for display. The key starts with the shop id. */
  put(key: string, data: Buffer, contentType: string): Promise<string>;
  get(key: string): Promise<{ data: Uint8Array; contentType: string } | null>;
  remove(key: string): Promise<void>;
  /** Key for a URL if the file belongs to this storage (otherwise null — e.g. demo photos) */
  keyFromUrl(url: string): string | null;
}

const KEY_RE = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*\.(jpg|png|webp)$/;
const PREFIX = '/api/files/';

export const storage: StorageDriver = {
  async put(key, data, contentType) {
    if (!KEY_RE.test(key)) throw new Error(`Invalid file key: ${key}`);
    const stationId = key.slice(0, key.indexOf('/'));
    await prisma.photo.create({ data: { key, stationId, contentType, data: new Uint8Array(data) } });
    return PREFIX + key;
  },

  async get(key) {
    if (!KEY_RE.test(key)) return null;
    return prisma.photo.findUnique({ where: { key }, select: { data: true, contentType: true } });
  },

  async remove(key) {
    await prisma.photo.deleteMany({ where: { key } });
  },

  keyFromUrl(url) {
    return url.startsWith(PREFIX) ? url.slice(PREFIX.length) : null;
  },
};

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
