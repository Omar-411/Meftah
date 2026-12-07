import "dotenv/config";
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { loadEnv } from "../config/env";
import { readAgencyWorkbook, type WorkbookRows } from "../infrastructure/import/agency-workbook";
import { addAgencyData, existingListingRefs, replaceWithAgencyData, type AddOutcome, type ImportOutcome } from "../infrastructure/import/import-agency-data";
import { publishPhotosToCloudinary } from "../infrastructure/import/cloud-photos";
import { normalizeRef } from "../infrastructure/import/listing-mapper";
import { copyFolderPhotos, localPhotoUrls, scanPhotoFolders, withFolderPhotos, type PhotoFolder, type PhotoFolderScan } from "../infrastructure/import/photo-folders";
import { CloudinaryUploader, parseCloudinaryUrl } from "../infrastructure/media/cloudinary";
import type { Database } from "../infrastructure/persistence/database";
import { MemoryDatabase } from "../infrastructure/persistence/memory-database";
import { MongoDatabase } from "../infrastructure/persistence/mongo-database";
import { CollectionAuthGateway } from "../infrastructure/persistence/repositories/auth";

/**
 * Replaces ALL the data in MongoDB with the agency's spreadsheets.
 *
 *   npm run import:excel -- --dry-run              reads the files and writes the report, touches nothing
 *   npm run import:excel                           wipes MONGODB_DB, then imports (asks "oui" first)
 *   npm run import:excel -- --add                  NON-destructive: only adds the references not in the database yet
 *                                                  (everything else, CRM edits included, is left untouched).
 *                                                  With --dry-run it reads the database to list what would be added.
 *   options: --location <file> --vente <file> (default: ../location.xlsx and ../vente.xlsx) --yes --report <file>
 *            --drafts   keep listings off the site (no photos) instead of publishing them with illustration photos
 *            --photos <dir>      a folder holding one sub-folder of photos per property, named by its reference
 *                                ("NAL7021", "AAL4039 loué"…). Repeat it for several folders; the first one wins on a duplicate.
 *                                Default: ../2/bien dispo then ../transfer-01a231fa/bien louee (those that exist).
 *            --all               also import the properties without real photos (with illustration photos);
 *                                by default ONLY properties that have real photos are imported
 *            --no-photos         ignore the photo folders (imports everything with illustration photos)
 *   Photos go to Cloudinary when CLOUDINARY_URL is set in .env (newbridge/listings/<REF>/1…; only new or changed files
 *   are sent, see .cloudinary-manifest.json), otherwise they are copied for the local site:
 *            --local-photos      copy locally even if CLOUDINARY_URL is set
 *            --photos-out <dir>  where local photos are copied (default: ../darcrm/public/photos → /photos/<REF>/1.jpg)
 *   Folders marked "loué"/"vendu" are imported as closed: kept in the CRM with their photos, hidden from the site.
 *
 * Needs ADMIN_EMAIL and ADMIN_PASSWORD in .env: that account is recreated and owns every listing.
 * By default listings are PUBLISHED with stand-in "photo d'illustration" pictures, so the site is full right away;
 * replace them with real photos from the CRM. Unreadable prices are shown as "Prix sur demande".
 */

const AGENCY_PHONE = "27 653 947";

function option(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  const value = index >= 0 ? process.argv[index + 1] : undefined;
  return value && !value.startsWith("--") ? value : fallback;
}

interface PhotoSummary {
  readonly scan: PhotoFolderScan;
  readonly matched: string[];
  readonly withoutPhotos: string[];
  readonly uploadFailures: string[];
  readonly closed: string[];
}

function writeReport(path: string, rows: WorkbookRows, outcome: ImportOutcome | AddOutcome, photos: PhotoSummary | null) {
  const alreadyThere = "alreadyThere" in outcome ? outcome.alreadyThere : null;
  const unused = photos ? [...photos.scan.byRef.values()].filter((folder) => !photos.matched.includes(folder.ref)).map((folder) => folder.folderName) : [];
  const lines = [
    `Import du ${new Date().toLocaleString("fr-FR")}`,
    `${outcome.listings.length} biens importés (${outcome.listings[0]?.visibility === "published" ? "publiés avec photos d'illustration" : "brouillons"}), dont ${outcome.listings.filter((l) => l.transaction === "rent").length} en location et ${outcome.listings.filter((l) => l.transaction === "sale").length} en vente.`,
    ...(alreadyThere ? [`Mode ajout : ${alreadyThere.length} références déjà en base laissées telles quelles.`] : []),
    "",
    `== Biens à compléter (${outcome.warnings.length}) ==`,
    ...outcome.warnings.map((warning) => `${warning.ref.padEnd(16)} ${warning.messages.join(" ; ")}   [${warning.source}]`),
    "",
    `== Lignes ignorées (${rows.skipped.length}) ==`,
    ...rows.skipped.map((row) => `${row.source} : ${row.reason}`),
    "",
    `== Feuilles non importées ==`,
    ...rows.ignoredSheets,
    ...(photos
      ? [
          "",
          `== Photos : ${photos.matched.length} biens avec leurs vraies photos, dont ${photos.closed.length} marqués loué/vendu (clôturés, masqués du site) ==`,
          `Clôturés : ${photos.closed.join(", ") || "aucun"}`,
          "",
          `== Biens Excel sans photos (${photos.withoutPhotos.length}) : ${photos.withoutPhotos.length && !outcome.listings.some((l) => photos.withoutPhotos.includes(l.ref)) ? "non importés" : "importés avec photos d'illustration"} ==`,
          photos.withoutPhotos.join(", "),
          "",
          ...(photos.uploadFailures.length > 0 ? [`== Échecs d'envoi Cloudinary (${photos.uploadFailures.length}) ==`, ...photos.uploadFailures, ""] : []),
          `== Dossiers photos sans bien dans les fichiers Excel (${unused.length}) ==`,
          ...unused,
          ...photos.scan.unreadable.map((name) => `${name}   (référence illisible)`),
          ...photos.scan.duplicates.map((name) => `${name}   (doublon, ignoré)`),
        ]
      : []),
  ];
  writeFileSync(path, `${lines.join("\n")}\n`, "utf8");
}

/** Every "--photos <dir>" given, or the agency's two default folders. */
function photoOptions(): string[] {
  const dirs = process.argv.flatMap((arg, index) => (arg === "--photos" && process.argv[index + 1] && !process.argv[index + 1]!.startsWith("--") ? [process.argv[index + 1]!] : []));
  return dirs.length > 0 ? dirs : ["../2/bien dispo", "../transfer-01a231fa/bien louee"];
}

async function confirm(question: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(question);
  rl.close();
  return answer.trim().toLowerCase() === "oui";
}

async function main() {
  const env = loadEnv();
  const dryRun = process.argv.includes("--dry-run");
  const add = process.argv.includes("--add");
  const publish = !process.argv.includes("--drafts");
  const rentPath = resolve(option("location", "../location.xlsx"));
  const salePath = resolve(option("vente", "../vente.xlsx"));
  const reportPath = resolve(option("report", "import-report.txt"));
  const photoDirs = photoOptions().map((dir) => resolve(dir)).filter((dir) => existsSync(dir));
  const keepAll = process.argv.includes("--all");
  const photosOut = resolve(option("photos-out", "../darcrm/public/photos"));
  const usePhotos = !process.argv.includes("--no-photos") && photoDirs.length > 0;
  const cloud = usePhotos && env.CLOUDINARY_URL && !process.argv.includes("--local-photos") ? parseCloudinaryUrl(env.CLOUDINARY_URL) : null;

  const rows = await readAgencyWorkbook(rentPath, "rent");
  await readAgencyWorkbook(salePath, "sale", rows);
  console.log(`Lu : ${rows.rows.length} biens, ${rows.skipped.length} lignes ignorées, feuilles non importées : ${rows.ignoredSheets.join(", ") || "aucune"}.`);

  if (!dryRun && (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD)) {
    throw new Error("Définissez ADMIN_EMAIL et ADMIN_PASSWORD dans .env : ce compte administrateur est recréé et reçoit tous les biens.");
  }
  const admin = { email: (env.ADMIN_EMAIL ?? "admin@exemple.tn").toLowerCase(), password: env.ADMIN_PASSWORD ?? "simulation-seulement", fullName: env.ADMIN_NAME };

  // The dry run goes through exactly the same code, against a throw-away in-memory database.
  // --add reads the real database even in a dry run, to know which references are new.
  let db: Database;
  let existing = new Set<string>();
  if (add) {
    db = await MongoDatabase.connect(env.MONGODB_URI, env.MONGODB_DB);
    existing = await existingListingRefs(db);
    const candidates = new Set(rows.rows.map((row) => normalizeRef(row.ref)).filter((ref): ref is string => ref !== null && !existing.has(ref)));
    console.log(`Mode ajout : ${existing.size} biens déjà en base, ${candidates.size} références nouvelles dans les fichiers Excel.`);
    const ok = dryRun || process.argv.includes("--yes") || (await confirm(`Ajouter ces biens à « ${env.MONGODB_DB} » (rien d'existant n'est modifié) ? (oui/non) `));
    if (!ok) {
      await db.close();
      console.log("Annulé, rien n'a été modifié.");
      return;
    }
  } else if (dryRun) {
    db = new MemoryDatabase();
  } else {
    db = await MongoDatabase.connect(env.MONGODB_URI, env.MONGODB_DB);
    const ok = process.argv.includes("--yes") || (await confirm(`Supprimer TOUTES les données de « ${env.MONGODB_DB} » et les remplacer par les fichiers Excel ? (oui/non) `));
    if (!ok) {
      await db.close();
      console.log("Annulé, rien n'a été modifié.");
      return;
    }
  }

  const scan = usePhotos ? scanPhotoFolders(photoDirs) : null;
  if (scan) console.log(`Photos : ${scan.byRef.size} dossiers lus dans ${photoDirs.join(" + ")}.`);
  else console.log("Photos : aucun dossier (photos d'illustration).");

  // Photos are published BEFORE the database is wiped: a failed upload leaves the current data untouched.
  const excelRefs = new Set(rows.rows.map((row) => normalizeRef(row.ref)).filter((ref): ref is string => ref !== null));
  const wanted: PhotoFolder[] = scan ? [...scan.byRef.values()].filter((folder) => excelRefs.has(folder.ref) && !existing.has(folder.ref) && folder.images.length > 0) : [];
  let photoUrls = new Map<string, string[]>(wanted.map((folder) => [folder.ref, localPhotoUrls(folder, folder.ref, "/photos")]));
  let uploadFailures: string[] = [];
  if (cloud && !dryRun) {
    console.log(`Envoi des photos vers Cloudinary (${cloud.cloudName}) pour ${wanted.length} biens…`);
    let lastShown = 0;
    const published = await publishPhotosToCloudinary(wanted, new CloudinaryUploader(cloud), {
      root: "newbridge/listings",
      manifestPath: resolve(".cloudinary-manifest.json"),
      onProgress: (done, total) => {
        if (done === total || done - lastShown >= 100) {
          lastShown = done;
          console.log(`  ${done}/${total} photos`);
        }
      },
    });
    photoUrls = published.urls;
    uploadFailures = published.failures;
    console.log(`Cloudinary : ${published.uploaded} photos envoyées, ${published.reused} déjà en ligne, ${published.failures.length} échecs.`);
    if (published.failures.length > 0) console.log(`  Biens concernés laissés de côté (détail dans le rapport) : ${[...new Set(published.failures.map((line) => line.split(" : ")[0]))].join(", ")}`);
  } else if (cloud) {
    console.log(`Simulation : les photos seraient envoyées vers Cloudinary (${cloud.cloudName}).`);
  }

  try {
    const matched: string[] = [];
    const withoutPhotos: string[] = [];
    const closed: string[] = [];
    const transform = scan
      ? (listing: Parameters<typeof withFolderPhotos>[0]) => {
          const folder = scan.byRef.get(listing.ref);
          const urls = photoUrls.get(listing.ref);
          if (!folder || !urls || urls.length === 0) {
            withoutPhotos.push(listing.ref);
            return keepAll ? listing : null;
          }
          matched.push(listing.ref);
          if (folder.closed) closed.push(listing.ref);
          return withFolderPhotos(listing, folder, urls);
        }
      : undefined;
    const outcome = add
      ? await addAgencyData(db, admin.email, rows, { publish, dryRun, transform })
      : await replaceWithAgencyData(db, new CollectionAuthGateway(db), admin, rows, { phone: AGENCY_PHONE }, { publish, transform });
    if (scan && !dryRun && !cloud) {
      for (const ref of matched) copyFolderPhotos(scan.byRef.get(ref)!, ref, photosOut);
      console.log(`Photos copiées dans ${photosOut} pour ${matched.length} biens.`);
    }
    writeReport(reportPath, rows, outcome, scan ? { scan, matched, closed, withoutPhotos, uploadFailures } : null);
    if (scan) {
      console.log(`${matched.length} biens avec leurs vraies photos, dont ${closed.length} loués/vendus importés comme clôturés (masqués du site).`);
      console.log(`${withoutPhotos.length} biens Excel sans photos ${keepAll ? "importés avec photos d'illustration" : "laissés de côté (--all pour les importer)"}.`);
    }
    const online = outcome.listings.filter((l) => l.visibility === "published" && l.status === "available");
    const rentOnline = online.filter((l) => l.transaction === "rent").length;
    console.log(`${dryRun ? "Simulation : " : ""}${outcome.listings.length} biens ${dryRun ? "seraient importés" : "importés"} (${publish ? `${online.length} en ligne : ${rentOnline} à louer, ${online.length - rentOnline} à vendre` : "en brouillon"}), propriétaire ${outcome.admin.email}.`);
    console.log(`${outcome.warnings.length} biens ont des informations à compléter. Rapport : ${reportPath}`);
    if (!dryRun && !publish) console.log("Les biens sont en brouillon : publiez-les depuis le CRM.");
  } finally {
    await db.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
