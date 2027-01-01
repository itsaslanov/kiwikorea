// Object storage for photos, through the S3 API.
// Today: Supabase Storage (S3-compatible). Later: Cloudflare R2. Switching = changing .env only.
// SERVER ONLY: uses secret access keys that bypass Storage RLS. Never import from a "use client" file.
//
// The database stores only the object key (e.g. "listings/<userId>/<uuid>.webp").
// URLs are built from the key when rendering: publicUrl(key).
import { DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function env(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name} (see .env.example → Storage)`);
  return value;
}

let client: S3Client | undefined;

function s3() {
  client ??= new S3Client({
    endpoint: env("STORAGE_ENDPOINT"),
    region: env("STORAGE_REGION"),
    forcePathStyle: true, // Supabase needs path-style URLs; R2 accepts them too
    credentials: {
      accessKeyId: env("STORAGE_ACCESS_KEY_ID"),
      secretAccessKey: env("STORAGE_SECRET_ACCESS_KEY"),
    },
  });
  return client;
}

const bucket = () => env("STORAGE_BUCKET");

/** Allowed upload types → file extension. The browser converts photos to WebP (JPEG where WebP encoding isn't supported). */
export const PHOTO_CONTENT_TYPES = { "image/webp": "webp", "image/jpeg": "jpg" } as const;
export type PhotoContentType = keyof typeof PHOTO_CONTENT_TYPES;

export function isPhotoContentType(value: string): value is PhotoContentType {
  return Object.hasOwn(PHOTO_CONTENT_TYPES, value);
}

/** Every full-size photo has a small thumbnail next to it: "a/b.webp" → "a/b_thumb.webp". */
export function thumbKeyFor(key: string) {
  return key.replace(/(\.[a-z0-9]+)$/i, "_thumb$1");
}

// Public URLs (browser-safe, no secrets) live in ./public-url so client components can build them too.
export { avatarUrl, publicUrl } from "./public-url";

/**
 * Presigned PUT URL so the browser uploads straight to storage (the file never passes through our server).
 * Content-Type and Content-Length are signed: the upload must match them exactly.
 */
export async function presignUpload(key: string, contentType: PhotoContentType, contentLength: number, expiresInSeconds = 300) {
  const command = new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType, ContentLength: contentLength });
  return getSignedUrl(s3(), command, {
    expiresIn: expiresInSeconds,
    signableHeaders: new Set(["content-type", "content-length"]),
  });
}

/** Server-side upload (seed script). */
export async function putObject(key: string, body: Uint8Array, contentType: string) {
  await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: contentType }));
}

export async function objectExists(key: string) {
  try {
    await s3().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return true;
  } catch {
    return false;
  }
}

/** Read an object on the server (AI photo analysis). Null when it's missing or unreadable. */
export async function getObject(key: string): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  try {
    const res = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
    if (!res.Body) return null;
    const bytes = await res.Body.transformToByteArray();
    return { bytes, contentType: res.ContentType ?? "" };
  } catch {
    return null;
  }
}

export async function deleteObjects(keys: string[]) {
  if (keys.length === 0) return;
  await s3().send(new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } }));
}

/** Delete every object under a folder, e.g. "listings/<userId>/" (account purge). Pages through 1000 at a time. */
export async function deletePrefix(prefix: string) {
  if (!prefix.endsWith("/") || prefix.length < 10) throw new Error("deletePrefix needs a specific folder like listings/<userId>/");
  let token: string | undefined;
  do {
    const page = await s3().send(new ListObjectsV2Command({ Bucket: bucket(), Prefix: prefix, ContinuationToken: token, MaxKeys: 1000 }));
    await deleteObjects((page.Contents ?? []).flatMap((o) => (o.Key ? [o.Key] : [])));
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
}
