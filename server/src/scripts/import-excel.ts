import "dotenv/config";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { loadEnv } from "../config/env";
import { readAgencyWorkbook, type WorkbookRows } from "../infrastructure/import/agency-workbook";
import { replaceWithAgencyData, type ImportOutcome } from "../infrastructure/import/import-agency-data";
import type { Database } from "../infrastructure/persistence/database";
import { MemoryDatabase } from "../infrastructure/persistence/memory-database";
import { MongoDatabase } from "../infrastructure/persistence/mongo-database";
import { CollectionAuthGateway } from "../infrastructure/persistence/repositories/auth";

/**
 * Replaces ALL the data in MongoDB with the agency's spreadsheets.
 *
 *   npm run import:excel -- --dry-run              reads the files and writes the report, touches nothing
 *   npm run import:excel                           wipes MONGODB_DB, then imports (asks "oui" first)
 *   options: --location <file> --vente <file> (default: ../location.xlsx and ../vente.xlsx) --yes --report <file>
 *            --drafts   keep listings off the site (no photos) instead of publishing them with illustration photos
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

function writeReport(path: string, rows: WorkbookRows, outcome: ImportOutcome) {
  const lines = [
    `Import du ${new Date().toLocaleString("fr-FR")}`,
    `${outcome.listings.length} biens importés (${outcome.listings[0]?.visibility === "published" ? "publiés avec photos d'illustration" : "brouillons"}), dont ${outcome.listings.filter((l) => l.transaction === "rent").length} en location et ${outcome.listings.filter((l) => l.transaction === "sale").length} en vente.`,
    "",
    `== Biens à compléter (${outcome.warnings.length}) ==`,
    ...outcome.warnings.map((warning) => `${warning.ref.padEnd(16)} ${warning.messages.join(" ; ")}   [${warning.source}]`),
    "",
    `== Lignes ignorées (${rows.skipped.length}) ==`,
    ...rows.skipped.map((row) => `${row.source} : ${row.reason}`),
    "",
    `== Feuilles non importées ==`,
    ...rows.ignoredSheets,
  ];
  writeFileSync(path, `${lines.join("\n")}\n`, "utf8");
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
  const publish = !process.argv.includes("--drafts");
  const rentPath = resolve(option("location", "../location.xlsx"));
  const salePath = resolve(option("vente", "../vente.xlsx"));
  const reportPath = resolve(option("report", "import-report.txt"));

  const rows = await readAgencyWorkbook(rentPath, "rent");
  await readAgencyWorkbook(salePath, "sale", rows);
  console.log(`Lu : ${rows.rows.length} biens, ${rows.skipped.length} lignes ignorées, feuilles non importées : ${rows.ignoredSheets.join(", ") || "aucune"}.`);

  if (!dryRun && (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD)) {
    throw new Error("Définissez ADMIN_EMAIL et ADMIN_PASSWORD dans .env : ce compte administrateur est recréé et reçoit tous les biens.");
  }
  const admin = { email: (env.ADMIN_EMAIL ?? "admin@exemple.tn").toLowerCase(), password: env.ADMIN_PASSWORD ?? "simulation-seulement", fullName: env.ADMIN_NAME };

  // The dry run goes through exactly the same code, against a throw-away in-memory database.
  let db: Database;
  if (dryRun) {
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

  try {
    const outcome = await replaceWithAgencyData(db, new CollectionAuthGateway(db), admin, rows, { phone: AGENCY_PHONE }, { publish });
    writeReport(reportPath, rows, outcome);
    console.log(`${dryRun ? "Simulation : " : ""}${outcome.listings.length} biens ${dryRun ? "seraient importés" : "importés"} ${publish ? "et publiés (photos d'illustration)" : "en brouillon"}, propriétaire ${outcome.admin.email}.`);
    console.log(`${outcome.warnings.length} biens ont des informations à compléter. Rapport : ${reportPath}`);
    if (!dryRun) console.log(publish ? "Les biens sont en ligne. Remplacez les photos d'illustration par les vraies depuis le CRM." : "Ajoutez les photos puis publiez les biens depuis le CRM.");
  } finally {
    await db.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
