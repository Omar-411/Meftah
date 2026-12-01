import { basename } from "node:path";
import ExcelJS from "exceljs";
import type { TransactionType } from "../../domain/listing/catalog";
import { cleanText, normalizeKey, normalizeRef, type RawListing } from "./listing-mapper";

/**
 * Reads the agency's two spreadsheets (rentals: location.xlsx, sales: vente.xlsx) into raw rows.
 * Each sheet has its own layout, so each gets its own reader. Sheets that are not listings (the client list
 * "Feuille 4") are ignored on purpose.
 */

export interface SkippedRow {
  readonly source: string;
  readonly reason: string;
}

export interface WorkbookRows {
  readonly rows: RawListing[];
  readonly skipped: SkippedRow[];
  readonly ignoredSheets: string[];
}

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if ("richText" in value) return value.richText.map((part) => part.text).join("");
  if ("text" in value && typeof value.text === "string") return value.text;
  if ("hyperlink" in value) return String(value.hyperlink);
  if ("result" in value) return value.result === undefined || value.result === null ? "" : String(value.result);
  return "";
}

/** 1-based column → text, for one row. */
function rowCells(row: ExcelJS.Row, count: number): string[] {
  return Array.from({ length: count }, (_, index) => cellText(row.getCell(index + 1).value).trim());
}

const EMPTY: Omit<RawListing, "source" | "transaction" | "category" | "ref"> = {
  type: "", typology: "", location: "", furnished: "", locationDetails: "", description: "", price: "", contact: "", agent: "", availability: "", remark: "", extra: [],
};

type FieldName = keyof typeof EMPTY;

/** Header text (normalized, letters only) → field. Prefix match, so "typologie ( nombre de pieces )" works. */
const HEADER_FIELDS: ReadonlyArray<readonly [string, Exclude<FieldName, "extra">]> = [
  ["typedebien", "type"],
  ["typologie", "typology"],
  ["emplacement", "location"],
  ["meuble", "furnished"],
  ["detailssurlemplacement", "locationDetails"],
  ["description", "description"],
  ["prix", "price"],
  ["contact", "contact"],
  ["agent", "agent"],
  ["disponibilite", "availability"],
  ["remarque", "remark"],
];

const headerKey = (text: string) => normalizeKey(text).replace(/[^a-z]/g, "");

/** Sheets with a header row: "Habitation" in both files. */
function readHeaderSheet(sheet: ExcelJS.Worksheet, file: string, transaction: TransactionType, out: WorkbookRows) {
  const headerRow = sheet.getRow(1);
  const columns = new Map<number, string>();
  headerRow.eachCell((cell, column) => columns.set(column, headerKey(cellText(cell.value))));
  const refColumn = [...columns].find(([, key]) => key.startsWith("reference"))?.[0] ?? 1;

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const source = `${file} › ${sheet.name.trim()}, ligne ${rowNumber}`;
    const rawRef = cellText(row.getCell(refColumn).value).trim();
    if (!rawRef) return; // empty line (only the type drop-down is pre-filled)

    const fields: Record<string, string> = {};
    const extra: string[] = [];
    for (const [column, key] of columns) {
      if (column === refColumn) continue;
      const value = cellText(row.getCell(column).value).trim();
      if (!value) continue;
      const field = HEADER_FIELDS.find(([prefix]) => key.startsWith(prefix))?.[1];
      if (field) fields[field] = fields[field] ? `${fields[field]}\n${value}` : value;
      else extra.push(`${key === "localisation" ? "Localisation" : key || `Colonne ${column}`} : ${cleanText(value)}`);
    }
    pushRow(out, { ...EMPTY, ...fields, extra, source, transaction, category: "home", ref: rawRef });
  });
}

/** "Bureautique" (rentals): no header. ref | typology/surface | location | furnished | details | price | contact | agent | description */
function readOfficeSheet(sheet: ExcelJS.Worksheet, file: string, out: WorkbookRows) {
  sheet.eachRow((row, rowNumber) => {
    const [ref = "", typology = "", location = "", furnished = "", locationDetails = "", price = "", contact = "", agent = "", description = ""] = rowCells(row, 9);
    if (!ref) return;
    if (normalizeKey(ref) === "reference") return;
    const source = `${file} › ${sheet.name.trim()}, ligne ${rowNumber}`;
    pushRow(out, { ...EMPTY, source, transaction: "rent", category: "office", ref, typology, location, furnished, locationDetails, price, contact, agent, description });
  });
}

/**
 * "Commercial" (rentals). The first rows follow the header (ref | type | surface | price | pas de porte);
 * later rows were typed with a shifted layout (price in column 6, ad text in column 7, notes after).
 */
function readCommercialSheet(sheet: ExcelJS.Worksheet, file: string, out: WorkbookRows) {
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const cells = rowCells(row, 12);
    const [ref = "", type = "", surface = "", priceCol4 = "", col5 = "", col6 = "", col7 = ""] = cells;
    if (!ref) return;
    const source = `${file} › ${sheet.name.trim()}, ligne ${rowNumber}`;

    const longest = [col5, col7].reduce((best, text) => (text.length > best.length ? text : best), "");
    const description = longest.length > 40 ? longest : "";
    const extra: string[] = [];
    if (col5 && col5 !== description && col5 !== "-") extra.push(`FC ou pas de porte : ${cleanText(col5)}`);
    const notes = cells.slice(7).filter(Boolean).map(cleanText);
    // A price column that holds words ("local azn 4000") also tells where the shop is.
    const location = /[a-z]/i.test(col6) ? col6 : "";

    pushRow(out, {
      ...EMPTY,
      source,
      transaction: "rent",
      category: "commercial",
      ref,
      type,
      typology: surface,
      location,
      price: priceCol4 || col6,
      description,
      contact: notes.join(" "),
      remark: notes.join(" · "),
      extra,
    });
  });
}

/** "commerciale" (sales): one markdown ad per row, with "Référence : XXX" inside the text. */
function readSaleCommercialSheet(sheet: ExcelJS.Worksheet, file: string, out: WorkbookRows) {
  sheet.eachRow((row, rowNumber) => {
    const text = cellText(row.getCell(1).value).trim();
    if (!text) return;
    const source = `${file} › ${sheet.name.trim()}, ligne ${rowNumber}`;
    const ref = cleanText(text).match(/r[ée]f[ée]rence\s*:\s*([A-Za-z0-9-]+)/i)?.[1] ?? "";
    const price = cleanText(text).match(/prix\s*:\s*([^\n]+)/i)?.[1] ?? "";
    const description = cleanText(text).replace(/\n?r[ée]f[ée]rence\s*:[^\n]*/i, "").trim();
    pushRow(out, { ...EMPTY, source, transaction: "sale", category: "commercial", ref, type: "local commercial", description, price });
  });
}

function pushRow(out: WorkbookRows, row: RawListing) {
  if (!normalizeRef(row.ref)) {
    out.skipped.push({ source: row.source, reason: `référence « ${cleanText(row.ref) || "absente"} » invalide` });
    return;
  }
  out.rows.push(row);
}

type SheetReader = (sheet: ExcelJS.Worksheet, file: string, out: WorkbookRows) => void;

const SHEET_READERS: Record<TransactionType, Record<string, SheetReader>> = {
  rent: {
    habitation: (sheet, file, out) => readHeaderSheet(sheet, file, "rent", out),
    bureautique: readOfficeSheet,
    commercial: readCommercialSheet,
  },
  sale: {
    habitation: (sheet, file, out) => readHeaderSheet(sheet, file, "sale", out),
    commerciale: readSaleCommercialSheet,
  },
};

export async function readAgencyWorkbook(path: string, transaction: TransactionType, out: WorkbookRows = { rows: [], skipped: [], ignoredSheets: [] }): Promise<WorkbookRows> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(path);
  const file = basename(path);
  for (const sheet of workbook.worksheets) {
    const reader = SHEET_READERS[transaction][normalizeKey(sheet.name)];
    if (reader) reader(sheet, file, out);
    else out.ignoredSheets.push(`${file} › ${sheet.name.trim()}`);
  }
  return out;
}
