import type { ImportDataset, ImportPayload } from "../types";
import { isImportDataset, MAX_IMPORT_FILE_BYTES } from "../types";
import { parseCsv, tabularToPayload } from "./csv";
import { parseXlsx } from "./xlsx";

export interface ParsedImportRequest {
  dataset: ImportDataset;
  sourceId: string;
  payload: ImportPayload;
  fileName: string | null;
  fileFormat: "csv" | "xlsx" | "manual_csv";
}

export type ParseImportRequestResult =
  | { ok: true; input: ParsedImportRequest }
  | { ok: false; error: string; message: string };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(error: string, message: string): ParseImportRequestResult {
  return { ok: false, error, message };
}

/**
 * Reads an admin import request from multipart form data or JSON.
 * Accepts:
 * - multipart: dataset, sourceId, and either file (CSV/XLSX) or text (CSV pasted)
 * - JSON: dataset, sourceId, text (CSV pasted)
 */
export async function parseImportRequest(request: Request): Promise<ParseImportRequestResult> {
  const contentType = request.headers.get("content-type") ?? "";
  let datasetRaw = "";
  let sourceId = "";
  let fileName: string | null = null;
  let text: string | null = null;
  let buffer: Buffer | null = null;

  if (contentType.includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return fail("invalid_request", "The upload could not be read.");
    }
    datasetRaw = String(form.get("dataset") ?? "");
    sourceId = String(form.get("sourceId") ?? "").trim();
    const fileEntry = form.get("file");
    if (fileEntry && typeof fileEntry === "object" && "arrayBuffer" in fileEntry) {
      const file = fileEntry as File;
      fileName = (file.name || "upload.csv").trim().slice(0, 200);
      if (file.size === 0) return fail("empty_file", "The file is empty.");
      if (file.size > MAX_IMPORT_FILE_BYTES) {
        return fail("file_too_large", "The file is larger than 1 MB. Split it into smaller files.");
      }
      buffer = Buffer.from(await file.arrayBuffer());
    } else {
      text = String(form.get("text") ?? "");
      const nameField = form.get("fileName");
      fileName =
        typeof nameField === "string" && nameField.trim()
          ? nameField.trim().slice(0, 200)
          : "manual-entry.csv";
    }
  } else if (contentType.includes("application/json")) {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail("invalid_request", "The request body is not valid JSON.");
    }
    if (!body || typeof body !== "object") {
      return fail("invalid_request", "The request body must be a JSON object.");
    }
    const record = body as Record<string, unknown>;
    datasetRaw = typeof record.dataset === "string" ? record.dataset : "";
    sourceId = typeof record.sourceId === "string" ? record.sourceId.trim() : "";
    if (typeof record.text === "string") {
      text = record.text;
      fileName =
        typeof record.fileName === "string" && record.fileName.trim()
          ? record.fileName.trim().slice(0, 200)
          : "manual-entry.csv";
    } else {
      return fail("invalid_request", "Provide a file upload or CSV text.");
    }
  } else {
    return fail("invalid_request", "Send multipart form data or JSON.");
  }

  if (!isImportDataset(datasetRaw)) {
    return fail("invalid_dataset", 'dataset must be "products", "prices", "offers", or "flyers".');
  }
  const dataset = datasetRaw;
  if (!UUID_REGEX.test(sourceId)) {
    return fail("invalid_source", "Choose a valid data source.");
  }

  if (text !== null) {
    if (text.length > MAX_IMPORT_FILE_BYTES) {
      return fail("file_too_large", "The manual entry is larger than 1 MB. Split it into smaller files.");
    }
    if (!text.trim()) {
      return fail("empty_input", "Paste CSV rows or choose a file to upload.");
    }
    const tabular = parseCsv(text);
    const payload = tabularToPayload(tabular, dataset);
    if (payload.headers.length === 0) {
      return fail("empty_input", "No header row was found.");
    }
    return {
      ok: true,
      input: { dataset, sourceId, payload, fileName, fileFormat: "manual_csv" },
    };
  }

  if (!buffer) {
    return fail("empty_input", "Upload a CSV or Excel file.");
  }

  const lowerName = (fileName ?? "").toLowerCase();
  let format: "csv" | "xlsx";
  if (lowerName.endsWith(".xlsx")) {
    format = "xlsx";
  } else if (lowerName.endsWith(".xls")) {
    return fail(
      "unsupported_file_type",
      "Legacy .xls files are not supported. Save the file as .xlsx or .csv.",
    );
  } else if (lowerName.endsWith(".csv") || lowerName.endsWith(".txt")) {
    format = "csv";
  } else {
    format = buffer.length > 4 && buffer[0] === 0x50 && buffer[1] === 0x4b ? "xlsx" : "csv";
  }

  try {
    const tabular =
      format === "xlsx" ? parseXlsx(buffer) : parseCsv(buffer.toString("utf8"));
    const payload = tabularToPayload(tabular, dataset);
    if (payload.headers.length === 0) {
      return fail("empty_input", "No header row was found.");
    }
    return {
      ok: true,
      input: { dataset, sourceId, payload, fileName, fileFormat: format },
    };
  } catch {
    return fail(
      "invalid_file",
      format === "xlsx"
        ? "The Excel file could not be read. Save it as .xlsx or .csv and try again."
        : "The CSV file could not be read.",
    );
  }
}
