import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import type { CloudinaryUploader } from "../media/cloudinary";
import { photoFileNames, type PhotoFolder } from "./photo-folders";

/**
 * Publishes the photo folders to Cloudinary: "<root>/<REF>/<n>" (e.g. newbridge/listings/NAL7021/1).
 * A local manifest remembers what was already sent (source path, size, date), so a re-run only uploads new or
 * changed photos, and an interrupted run resumes where it stopped.
 */

interface ManifestEntry {
  readonly source: string;
  readonly size: number;
  readonly mtimeMs: number;
  readonly url: string;
}

type Manifest = Record<string, ManifestEntry>;

export interface CloudPublishResult {
  /** REF → photo URLs, in folder order. A ref is missing if one of its photos failed. */
  readonly urls: Map<string, string[]>;
  readonly uploaded: number;
  readonly reused: number;
  readonly failures: string[];
}

const CONCURRENCY = 6;

export async function publishPhotosToCloudinary(
  folders: readonly PhotoFolder[],
  uploader: CloudinaryUploader,
  options: { root: string; manifestPath: string; onProgress?: (done: number, total: number) => void },
): Promise<CloudPublishResult> {
  const manifest: Manifest = existsSync(options.manifestPath) ? (JSON.parse(readFileSync(options.manifestPath, "utf8")) as Manifest) : {};
  const save = () => writeFileSync(options.manifestPath, JSON.stringify(manifest, null, 1));

  const jobs = folders.flatMap((folder) =>
    photoFileNames(folder).map((fileName, index) => ({
      ref: folder.ref,
      index,
      source: folder.images[index]!,
      publicId: `${options.root}/${folder.ref}/${fileName.replace(/\.[^.]+$/, "")}`,
    })),
  );
  const results = new Map<string, string[]>(folders.map((folder) => [folder.ref, []]));
  const failedRefs = new Set<string>();
  const failures: string[] = [];
  let uploaded = 0;
  let reused = 0;
  let done = 0;
  let next = 0;

  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++]!;
      const { size, mtimeMs } = statSync(job.source);
      const known = manifest[job.publicId];
      try {
        let url: string;
        if (known && known.source === job.source && known.size === size && known.mtimeMs === mtimeMs) {
          url = known.url;
          reused += 1;
        } else {
          url = (await uploader.upload(job.source, job.publicId)).secureUrl;
          manifest[job.publicId] = { source: job.source, size, mtimeMs, url };
          uploaded += 1;
          if (uploaded % 25 === 0) save();
        }
        results.get(job.ref)![job.index] = url;
      } catch (error) {
        failedRefs.add(job.ref);
        failures.push(`${job.ref} : ${job.source} → ${error instanceof Error ? error.message : String(error)}`);
      }
      done += 1;
      options.onProgress?.(done, jobs.length);
    }
  };

  try {
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker));
  } finally {
    save();
  }
  for (const ref of failedRefs) results.delete(ref); // never publish a listing with holes in its photos
  return { urls: results, uploaded, reused, failures };
}
