import type { ImportDataset, ImportPayload, RawRow } from "../types";

export interface TabularRow {
  /** Spreadsheet row number. The header row is row 1. */
  rowNumber: number;
  cells: string[];
}

export interface TabularData {
  headers: string[];
  rows: TabularRow[];
}

/**
 * Parses CSV text with RFC 4180 quoting (quoted commas, escaped quotes,
 * and newlines inside quoted fields). Comma, semicolon, and tab delimiters
 * are detected from the first line. A UTF-8 BOM is removed.
 */
export function parseCsv(text: string): TabularData {
  const input = text.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(input);
  const records: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let field = "";
  let inQuotes = false;
  let line = 1;
  let recordLine = 1;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        if (char === "\n") line += 1;
        field += char;
      }
      continue;
    }

    if (char === '"' && field === "") {
      inQuotes = true;
      continue;
    }
    if (char === delimiter) {
      cells.push(field);
      field = "";
      continue;
    }
    if (char === "\r") continue;
    if (char === "\n") {
      cells.push(field);
      records.push({ line: recordLine, cells });
      cells = [];
      field = "";
      line += 1;
      recordLine = line;
      continue;
    }
    field += char;
  }

  if (field.length > 0 || cells.length > 0) {
    cells.push(field);
    records.push({ line: recordLine, cells });
  }

  // Drop rows that are completely empty.
  const nonEmpty = records.filter((record) =>
    record.cells.some((cell) => cell.trim() !== ""),
  );
  if (nonEmpty.length === 0) return { headers: [], rows: [] };

  const [headerRecord, ...dataRecords] = nonEmpty;
  return {
    headers: headerRecord.cells.map((cell) => cell.trim()),
    rows: dataRecords.map((record) => ({
      rowNumber: record.line,
      cells: record.cells.map((cell) => cell.trim()),
    })),
  };
}

function detectDelimiter(input: string): string {
  const firstLineEnd = input.search(/\r?\n/);
  const firstLine = firstLineEnd === -1 ? input : input.slice(0, firstLineEnd);
  const candidates = [",", ";", "\t"];
  let best = ",";
  let bestCount = 0;
  for (const candidate of candidates) {
    let count = 0;
    let inQuotes = false;
    for (const char of firstLine) {
      if (char === '"') inQuotes = !inQuotes;
      else if (!inQuotes && char === candidate) count += 1;
    }
    if (count > bestCount) {
      best = candidate;
      bestCount = count;
    }
  }
  return best;
}

const HEADER_ALIASES: Record<string, string> = {
  store: "supermarket_slug",
  store_slug: "supermarket_slug",
  supermarket: "supermarket_slug",
  branch: "branch_slug",
  name: "name_en",
  title: "title_en",
  product: "product_slug",
  barcode: "product_barcode",
  product_name: "product_name_en",
  brand: "brand",
  price_aed: "price",
  offer_price_aed: "offer_price",
  regular_price_aed: "regular_price",
  start_date: "valid_from",
  end_date: "valid_to",
  from_date: "valid_from",
  to_date: "valid_to",
  expiry_date: "valid_to",
  expiry: "valid_to",
};

/** Canonical column name: lowercase snake_case, with common aliases mapped. */
export function canonicalHeader(header: string, dataset?: ImportDataset): string {
  const key = header
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  // Products use the "barcode" column; prices and offers use "product_barcode".
  if (dataset === "products") {
    if (key === "barcode" || key === "product_barcode") return "barcode";
    return HEADER_ALIASES[key] ?? key;
  }
  return HEADER_ALIASES[key] ?? key;
}

/** Converts parsed tabular rows into the canonical import payload format. */
export function tabularToPayload(
  tabular: TabularData,
  dataset: ImportDataset,
): ImportPayload {
  const headers = tabular.headers.map((header) => canonicalHeader(header, dataset));
  const rows: RawRow[] = [];
  for (const row of tabular.rows) {
    const values: Record<string, string> = {};
    let hasValue = false;
    headers.forEach((header, index) => {
      const value = (row.cells[index] ?? "").trim();
      values[header] = value;
      if (value !== "") hasValue = true;
    });
    // Keep rows that have at least one non-empty cell. Empty rows are skipped.
    if (hasValue) {
      rows.push({ rowNumber: row.rowNumber, values });
    }
  }
  return { dataset, headers, rows };
}
