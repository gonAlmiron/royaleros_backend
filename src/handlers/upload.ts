import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl }               from '@aws-sdk/s3-request-presigner';
import { randomUUID }                 from 'crypto';
import { ok, badRequest, unauthorized, body } from '../types';
import type { AppEvent } from '../types';

const s3     = new S3Client({});
const BUCKET = process.env.UPLOADS_BUCKET!;
const CDN    = process.env.UPLOADS_CDN_URL!;    // e.g. https://cdn.royaleros.com or the CF domain

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export async function requestUpload(event: AppEvent, me: string | null) {
  if (!me) return unauthorized();

  const { filename, contentType } = body<{ filename?: string; contentType?: string }>(event);
  if (!filename || !contentType) return badRequest('filename and contentType required');
  if (!ALLOWED_TYPES.has(contentType)) return badRequest('Unsupported image type');

  const ext     = filename.split('.').pop() ?? 'jpg';
  const key     = `uploads/${me}/${randomUUID()}.${ext}`;

  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }),
    { expiresIn: 300 }
  );

  const fileUrl = `${CDN}/${key}`;
  return ok({ uploadUrl, fileUrl });
}
