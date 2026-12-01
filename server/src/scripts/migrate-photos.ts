import "dotenv/config";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { loadEnv } from "../config/env";
import type { Listing, ListingPhoto } from "../domain/listing/listing";
import { CloudinaryUploader, parseCloudinaryUrl } from "../infrastructure/media/cloudinary";
import { CloudinaryPhotoStorage, isInlinePhoto } from "../infrastructure/media/photo-storage";
import { PhotoStoringListingRepository } from "../infrastructure/media/photo-storing-listing-repository";
import { MongoDatabase } from "../infrastructure/persistence/mongo-database";
import { CollectionListingRepository } from "../infrastructure/persistence/repositories/catalog";

/**
 * Moves listing photos that only work on this machine to Cloudinary, without wiping anything:
 *  - inline photos ("data:image/…", added from the CRM before Cloudinary), through the normal save path;
 *  - local photos ("/photos/<REF>/1.jpg", from an Excel import run without CLOUDINARY_URL): the files in
 *    ../darcrm/public/photos are uploaded to newbridge/listings/<REF>/1 — the ids the import uses, so a later
 *    import overwrites them instead of duplicating.
 * A listing's links are swapped only once ALL its photos are uploaded. Safe to re-run.
 *
 *   npm run photos:migrate -- --dry-run    counts what would move, touches nothing
 *   npm run photos:migrate                 options: --public-dir <dir> (default ../darcrm/public)
 */

const isLocalPhoto = (url: string) => url.startsWith("/photos/");

function option(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  const value = index >= 0 ? process.argv[index + 1] : undefined;
  return value && !value.startsWith("--") ? value : fallback;
}

async function main() {
  const env = loadEnv();
  const dryRun = process.argv.includes("--dry-run");
  const publicDir = resolve(option("public-dir", "../darcrm/public"));
  if (!env.CLOUDINARY_URL) throw new Error("Définissez CLOUDINARY_URL dans .env.");
  const cloudinary = new CloudinaryUploader(parseCloudinaryUrl(env.CLOUDINARY_URL));

  const db = await MongoDatabase.connect(env.MONGODB_URI, env.MONGODB_DB);
  try {
    const collection = db.collection<Listing>("listings");
    const all = await collection.all();
    const count = (test: (url: string) => boolean) => all.reduce((sum, listing) => sum + listing.photos.filter((photo) => test(photo.url)).length, 0);
    const inlineListings = all.filter((listing) => listing.photos.some((photo) => isInlinePhoto(photo.url)));
    const localListings = all.filter((listing) => listing.photos.some((photo) => isLocalPhoto(photo.url)));
    console.log(`Base « ${env.MONGODB_DB} » : ${all.length} biens.`);
    console.log(`  ${count(isInlinePhoto)} photos dans la base (${inlineListings.length} biens), ${count(isLocalPhoto)} photos locales /photos (${localListings.length} biens).`);

    const missing = localListings.flatMap((listing) => listing.photos.filter((photo) => isLocalPhoto(photo.url) && !existsSync(localFile(publicDir, photo.url))).map((photo) => photo.url));
    if (missing.length > 0) console.log(`  ${missing.length} fichiers locaux introuvables dans ${publicDir} (ces biens seront ignorés), ex. ${missing[0]}`);
    if (dryRun || (inlineListings.length === 0 && localListings.length === 0)) return;

    let failed = 0;
    // 1. Inline photos: the same code path as a CRM save.
    const repository = new PhotoStoringListingRepository(new CollectionListingRepository(db), new CloudinaryPhotoStorage(cloudinary));
    for (const listing of inlineListings) {
      try {
        await repository.save(listing); // updatedAt kept: moving photos is not an edit of the ad
      } catch (error) {
        failed += 1;
        console.log(`  ${listing.ref} : échec (${error instanceof Error ? error.message : String(error)}), inchangé`);
      }
    }

    // 2. Local photos: upload the files, then swap the links of each listing in one write.
    let done = 0;
    for (const listing of localListings) {
      try {
        const photos = await Promise.all(
          listing.photos.map(async (photo): Promise<ListingPhoto> => {
            if (!isLocalPhoto(photo.url)) return photo;
            const file = localFile(publicDir, photo.url);
            if (!existsSync(file)) throw new Error(`fichier introuvable : ${file}`);
            const publicId = `newbridge/listings/${photo.url.replace(/^\/photos\//, "").replace(/\.[^./]+$/, "")}`;
            return { ...photo, url: (await cloudinary.upload(file, decodeURIComponent(publicId))).secureUrl };
          }),
        );
        // Re-read just before writing, so a CRM edit made during the migration is not overwritten.
        const current = await collection.get(listing.id);
        if (!current || JSON.stringify(current.photos) !== JSON.stringify(listing.photos)) throw new Error("modifié pendant la migration, relancez");
        await collection.put({ ...current, photos });
        done += 1;
        if (done % 20 === 0 || done === localListings.length) console.log(`  ${done}/${localListings.length} biens`);
      } catch (error) {
        failed += 1;
        console.log(`  ${listing.ref} : échec (${error instanceof Error ? error.message : String(error)}), inchangé`);
      }
    }
    console.log(`Terminé : ${inlineListings.length + localListings.length - failed} biens migrés, ${failed} échecs${failed ? " (relancez la commande pour réessayer)" : ""}.`);
  } finally {
    await db.close();
  }
}

/** "/photos/NAL7021/1.jpg" → <publicDir>/photos/NAL7021/1.jpg */
function localFile(publicDir: string, url: string): string {
  return join(publicDir, ...decodeURIComponent(url).split("/").filter(Boolean));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
