import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";

export interface MediaUploadResult {
  url: string;
  mode: "s3_r2" | "local";
  contentType: "image/webp";
  bytes: number;
}

/**
 * Compresses any uploaded menu photo into crisp WebP (max 1000px wide) via sharp,
 * then uploads to S3/Cloudflare R2 when configured or saves locally under public/uploads/.
 */
export async function uploadMenuImageWebP(
  inputBuffer: Buffer,
  originalName: string
): Promise<MediaUploadResult> {
  const webpBuffer = await sharp(inputBuffer)
    .rotate()
    .resize({ width: 1000, height: 750, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const safeSlug = originalName
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "dish";
  const uniqueSuffix = crypto.randomBytes(4).toString("hex");
  const filename = `${safeSlug}-${uniqueSuffix}.webp`;

  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const region = process.env.S3_REGION?.trim() || "auto";
  const publicBase = process.env.S3_PUBLIC_BASE_URL?.trim()?.replace(/\/$/, "");

  if (bucket && accessKeyId && secretAccessKey && publicBase) {
    const client = new S3Client({
      region,
      endpoint: endpoint || undefined,
      credentials: { accessKeyId, secretAccessKey },
    });
    const key = `menu/${filename}`;
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: webpBuffer,
        ContentType: "image/webp",
        CacheControl: "public, max-age=31536000, immutable",
      })
    );
    return {
      url: `${publicBase}/${key}`,
      mode: "s3_r2",
      contentType: "image/webp",
      bytes: webpBuffer.length,
    };
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, filename), webpBuffer);

  return {
    url: `/uploads/${filename}`,
    mode: "local",
    contentType: "image/webp",
    bytes: webpBuffer.length,
  };
}
