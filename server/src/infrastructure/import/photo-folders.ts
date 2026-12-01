import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { extname, join } from "node:path";
import { MAX_PHOTOS, type Listing, type ListingPhoto } from "../../domain/listing/listing";
import { normalizeRef } from "./listing-mapper";

/**
 * Real photos for imported listings, from one folder per property named after its reference:
 *   "NAL7021", "AAL4039 loué", "BAL4078COLLAB loué", "YAV6026 vendu", "NBL4009 loué - Copie"…
 * The first word is the reference. A folder marked "loué(e)" / "vendu(e)" is a property already rented or sold:
 * it is imported as closed (kept in the CRM with its photos, never shown on the public site).
 * An optional .txt in the folder is the ad text, used when the spreadsheet has no description.
 */

const IMAGE_EXTENSIONS = new Map([
  [".jpg", ".jpg"],
  [".jpeg", ".jpg"],
  [".jfif", ".jpg"], // JFIF is plain JPEG; ".jpg" so every server sends image/jpeg
  [".png", ".png"],
  [".webp", ".webp"],
  [".avif", ".avif"],
]);

const DONE_MARK = /(^|\s)(lou[ée]e?|vendue?)(\s|$)/i;

export interface PhotoFolder {
  readonly ref: string;
  readonly folderName: string;
  readonly closed: boolean;
  readonly images: readonly string[]; // absolute paths, sorted
  readonly adText: string;
}

export interface PhotoFolderScan {
  readonly byRef: Map<string, PhotoFolder>;
  /** Folders whose name does not start with a readable reference, and duplicates ("… - Copie"). */
  readonly unreadable: string[];
  readonly duplicates: string[];
}

export function parseFolderName(name: string): { ref: string; closed: boolean } | null {
  const ref = normalizeRef(name.trim().split(/\s+/)[0] ?? "");
  return ref ? { ref, closed: DONE_MARK.test(name) } : null;
}

/** Several roots ("bien dispo", "bien louee"…): when a reference appears twice, the first root wins. */
export function scanPhotoFolders(roots: string | readonly string[]): PhotoFolderScan {
  const byRef = new Map<string, PhotoFolder>();
  const unreadable: string[] = [];
  const duplicates: string[] = [];
  for (const root of typeof roots === "string" ? [roots] : roots) scanRoot(root, byRef, unreadable, duplicates);
  return { byRef, unreadable, duplicates };
}

function scanRoot(root: string, byRef: Map<string, PhotoFolder>, unreadable: string[], duplicates: string[]): void {
  const folders = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.length - b.length || a.localeCompare(b)); // "X loué" before "X loué - Copie"

  for (const folderName of folders) {
    const parsed = parseFolderName(folderName);
    if (!parsed) {
      unreadable.push(join(root, folderName));
      continue;
    }
    if (byRef.has(parsed.ref)) {
      duplicates.push(join(root, folderName));
      continue;
    }
    const dir = join(root, folderName);
    const files = readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => entry.name).sort();
    const images = files.filter((file) => IMAGE_EXTENSIONS.has(extname(file).toLowerCase())).map((file) => join(dir, file));
    const textFile = files.find((file) => extname(file).toLowerCase() === ".txt");
    const adText = textFile ? readFileSync(join(dir, textFile), "utf8").replace(/^﻿/, "").trim() : "";
    byRef.set(parsed.ref, { ref: parsed.ref, folderName, closed: parsed.closed, images, adText });
  }
}

/** Published file name of each image, in order: "1.jpg", "2.webp"… (at most MAX_PHOTOS). */
export function photoFileNames(folder: PhotoFolder): string[] {
  return folder.images.slice(0, MAX_PHOTOS).map((path, index) => `${index + 1}${IMAGE_EXTENSIONS.get(extname(path).toLowerCase())}`);
}

/** Where the site finds a folder copied by copyFolderPhotos: "<urlBase>/<REF>/1.jpg"… */
export function localPhotoUrls(folder: PhotoFolder, ref: string, urlBase: string): string[] {
  return photoFileNames(folder).map((fileName) => `${urlBase}/${encodeURIComponent(ref)}/${fileName}`);
}

/**
 * The listing with its real photos (replacing stand-ins), closed if the folder says rented/sold. Pure.
 * `urls` are the published photos, in folder order (local paths or Cloudinary links).
 */
export function withFolderPhotos(listing: Listing, folder: PhotoFolder, urls: readonly string[]): Listing {
  const names = photoFileNames(folder);
  const photos: ListingPhoto[] = urls.slice(0, MAX_PHOTOS).map((url, index) => ({
    id: `ph_${listing.ref.toLowerCase()}_${index + 1}`,
    fileName: names[index] ?? `${index + 1}.jpg`,
    url,
    alt: `${listing.title} – photo ${index + 1}`,
  }));
  return {
    ...listing,
    photos: photos.length > 0 ? photos : listing.photos,
    description: listing.description.trim() ? listing.description : folder.adText,
    status: folder.closed ? "closed" : listing.status,
  };
}

/** Copies one folder's images to <outDir>/<REF>/1.jpg… (the REF folder is emptied first, so re-imports stay clean). */
export function copyFolderPhotos(folder: PhotoFolder, ref: string, outDir: string): void {
  const target = join(outDir, ref);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  const names = photoFileNames(folder);
  names.forEach((name, index) => copyFileSync(folder.images[index]!, join(target, name)));
}
