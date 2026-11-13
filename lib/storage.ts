import "server-only"
import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { env, selfieEnabled } from "@/lib/env"

/**
 * Storage ảnh selfie (S3 / RustFS nội bộ) — FR-022, FR-023. Bucket riêng tư; ảnh chỉ xem qua URL ký sẵn 5 phút (API-023).
 * Không gọi trong transaction database (CLAUDE.md, §4.8): upload trước, xoá ở cron.
 */

let client: S3Client | null = null

function s3(): S3Client {
  if (!selfieEnabled()) throw new Error("Storage selfie chưa cấu hình (S3_*)")
  client ??= new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: true, // RustFS / MinIO: bucket trong đường dẫn
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID!, secretAccessKey: env.S3_SECRET_ACCESS_KEY! },
  })
  return client
}

const bucket = () => env.S3_BUCKET_SELFIE!

export async function putSelfieObject(key: string, body: Uint8Array) {
  await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: "image/jpeg", ContentLength: body.byteLength }))
}

export async function deleteSelfieObject(key: string) {
  await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }))
}

/** URL xem ảnh hết hạn sau `seconds` giây (API-023: 5 phút). */
export function selfieUrl(key: string, seconds = 300) {
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: bucket(), Key: key }), { expiresIn: seconds })
}

/** Liệt kê object theo tiền tố (cron dọn object mồ côi) — tối đa `limit`. */
export async function listSelfieObjects(prefix: string, limit = 1000): Promise<{ key: string; lastModified: Date | null }[]> {
  const out: { key: string; lastModified: Date | null }[] = []
  let token: string | undefined
  do {
    const r = await s3().send(new ListObjectsV2Command({ Bucket: bucket(), Prefix: prefix, ContinuationToken: token, MaxKeys: 1000 }))
    for (const o of r.Contents ?? []) if (o.Key) out.push({ key: o.Key, lastModified: o.LastModified ?? null })
    token = r.IsTruncated ? r.NextContinuationToken : undefined
  } while (token && out.length < limit)
  return out.slice(0, limit)
}
