import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";

/**
 * Minimal Cloudinary client: signed uploads over the REST API (no SDK).
 * https://cloudinary.com/documentation/upload_images#generating_authentication_signatures
 */

export interface CloudinaryCredentials {
  readonly cloudName: string;
  readonly apiKey: string;
  readonly apiSecret: string;
}

/** cloudinary://<api_key>:<api_secret>@<cloud_name> */
export function parseCloudinaryUrl(url: string): CloudinaryCredentials {
  const match = /^cloudinary:\/\/([^:\s]+):([^@\s]+)@([^\s/]+)$/.exec(url.trim());
  if (!match) throw new Error("CLOUDINARY_URL invalide : attendu cloudinary://<api_key>:<api_secret>@<cloud_name>.");
  return { apiKey: decodeURIComponent(match[1]!), apiSecret: decodeURIComponent(match[2]!), cloudName: match[3]! };
}

/** Cloudinary's signature: sha1 of the sorted "key=value" pairs joined by "&", followed by the secret. */
export function signParams(params: Readonly<Record<string, string>>, apiSecret: string): string {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(payload + apiSecret).digest("hex");
}

export interface UploadedImage {
  readonly secureUrl: string;
  readonly bytes: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class CloudinaryUploader {
  constructor(private readonly credentials: CloudinaryCredentials) {}

  get cloudName(): string {
    return this.credentials.cloudName;
  }

  /** Uploads (or replaces) a local file at `publicId`, e.g. "newbridge/listings/NAL7021/1". Retries transient failures. */
  async upload(filePath: string, publicId: string): Promise<UploadedImage> {
    const bytes = await readFile(filePath);
    return withRetries(() => this.sendUpload(new Blob([new Uint8Array(bytes)]), basename(filePath), publicId));
  }

  /** Same, from a "data:image/…;base64,…" URL (what the CRM photo picker sends). Cloudinary accepts it as-is. */
  uploadDataUrl(dataUrl: string, publicId: string): Promise<UploadedImage> {
    return withRetries(() => this.sendUpload(dataUrl, null, publicId));
  }

  /** Deletes an image and purges it from the CDN. Deleting an image that no longer exists is not an error. */
  async destroy(publicId: string): Promise<void> {
    await withRetries(() => this.signedPost("destroy", { invalidate: "true", public_id: publicId }, null, null));
  }

  /**
   * The public id of one of OUR delivery URLs, or null for anything else:
   * https://res.cloudinary.com/<cloud>/image/upload/[<transformations>/]v123/<public_id>.<ext>
   */
  publicIdOf(url: string): string | null {
    const prefix = `https://res.cloudinary.com/${this.credentials.cloudName}/image/upload/`;
    if (!url.startsWith(prefix)) return null;
    const parts = url.slice(prefix.length).split("?")[0]!.split("/");
    const version = parts.findIndex((part) => /^v\d+$/.test(part));
    const rest = version >= 0 ? parts.slice(version + 1) : parts;
    const path = decodeURIComponent(rest.join("/")).replace(/\.[a-z0-9]+$/i, "");
    return path || null;
  }

  private async sendUpload(file: Blob | string, fileName: string | null, publicId: string): Promise<UploadedImage> {
    const body = await this.signedPost("upload", { overwrite: "true", public_id: publicId }, file, fileName);
    if (!body.secure_url) throw new CloudinaryError(502, "réponse sans URL");
    return { secureUrl: body.secure_url, bytes: body.bytes ?? 0 };
  }

  private async signedPost(
    action: "upload" | "destroy",
    extra: Record<string, string>,
    file: Blob | string | null,
    fileName: string | null,
  ): Promise<{ secure_url?: string; bytes?: number; result?: string }> {
    const params: Record<string, string> = { ...extra, timestamp: String(Math.floor(Date.now() / 1000)) };
    const form = new FormData();
    for (const [key, value] of Object.entries(params)) form.set(key, value);
    form.set("api_key", this.credentials.apiKey);
    form.set("signature", signParams(params, this.credentials.apiSecret));
    if (file instanceof Blob) form.set("file", file, fileName ?? "photo");
    else if (file !== null) form.set("file", file);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${this.credentials.cloudName}/image/${action}`, { method: "POST", body: form });
    const body = (await response.json().catch(() => ({}))) as { secure_url?: string; bytes?: number; result?: string; error?: { message?: string } };
    if (!response.ok) throw new CloudinaryError(response.status, body.error?.message ?? `HTTP ${response.status}`);
    return body;
  }
}

/** Retries network errors, 5xx and 429 (twice, with a short back-off). A 4xx is our fault: retrying won't help. */
async function withRetries<T>(run: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      lastError = error;
      if (error instanceof CloudinaryError && error.status < 500 && error.status !== 429) break;
      if (attempt < 3) await sleep(1000 * attempt);
    }
  }
  throw lastError;
}

export class CloudinaryError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(`Cloudinary : ${message}`);
  }
}
