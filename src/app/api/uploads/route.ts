import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { errorResponse, HttpError, requireApiSession } from '@/lib/api';
import { detectImage, storage } from '@/lib/storage';
import { generateToken } from '@/lib/tokens';
import { MAX_UPLOAD_BYTES } from '@/lib/constants';

export const runtime = 'nodejs';

/**
 * Defect photo upload: multipart/form-data { file, itemId }.
 * Validation: size ≤ 5 MB, JPEG/PNG/WebP detected by file signature.
 */
export async function POST(req: Request) {
  try {
    const session = await requireApiSession();

    const declared = Number(req.headers.get('content-length') ?? 0);
    if (declared > MAX_UPLOAD_BYTES + 64 * 1024) throw new HttpError(413, 'File is larger than 5 MB');

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new HttpError(400, 'Expected multipart/form-data');
    }
    const file = form.get('file');
    const itemId = form.get('itemId');
    if (!(file instanceof File)) throw new HttpError(400, 'No file provided');
    if (typeof itemId !== 'string' || !itemId) throw new HttpError(400, 'Inspection item is missing');
    if (file.size === 0) throw new HttpError(400, 'File is empty');
    if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, 'File is larger than 5 MB');

    const item = await prisma.inspectionItem.findFirst({
      where: { id: itemId, inspection: { stationId: session.stationId } },
      select: { id: true, inspectionId: true, photoUrl: true, inspection: { select: { status: true } } },
    });
    if (!item) throw new HttpError(404, 'Inspection item not found');
    if (item.inspection.status !== 'DRAFT') throw new HttpError(409, 'A completed inspection cannot be changed');

    const buffer = Buffer.from(await file.arrayBuffer());
    const kind = detectImage(buffer);
    if (!kind) throw new HttpError(415, 'Only JPEG, PNG or WebP images are allowed');

    const key = `${session.stationId}/${item.inspectionId}/${generateToken(12)}.${kind.ext}`;
    const url = await storage.put(key, buffer, kind.mime);

    await prisma.inspectionItem.update({ where: { id: item.id }, data: { photoUrl: url } });

    if (item.photoUrl) {
      const oldKey = storage.keyFromUrl(item.photoUrl);
      if (oldKey) await storage.remove(oldKey);
    }

    return NextResponse.json({ photoUrl: url }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
