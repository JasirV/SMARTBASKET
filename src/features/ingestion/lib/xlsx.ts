import { inflateRawSync } from "node:zlib";
import type { TabularData, TabularRow } from "./csv";

/**
 * Small, dependency-free XLSX reader.
 *
 * Reads the first worksheet from an .xlsx file (Office Open XML zip) using
 * only Node's built-in zlib. Supports shared strings, inline strings, numbers,
 * booleans, and cached formula values. Formatting and styles are ignored:
 * date cells come through as Excel serial numbers and are converted by
 * parseDateValue during validation.
 */

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const MAX_ENTRY_BYTES = 10_000_000;
const MAX_TOTAL_BYTES = 25_000_000;

function readZipEntries(buffer: Buffer): Map<string, Buffer> {
  let eocd = -1;
  const min = Math.max(0, buffer.length - 65_557);
  for (let i = buffer.length - 22; i >= min; i -= 1) {
    if (buffer.readUInt32LE(i) === EOCD_SIGNATURE) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("xlsx_zip_invalid");

  const totalEntries = buffer.readUInt16LE(eocd + 10);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  const entries = new Map<string, Buffer>();
  let offset = centralOffset;
  let totalBytes = 0;

  for (let i = 0; i < totalEntries; i += 1) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== CENTRAL_SIGNATURE) {
      throw new Error("xlsx_zip_invalid");
    }
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString("utf8", offset + 46, offset + 46 + nameLength);
    offset += 46 + nameLength + extraLength + commentLength;

    if (name.endsWith("/")) continue;
    if (uncompressedSize > MAX_ENTRY_BYTES) throw new Error("xlsx_entry_too_large");

    if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== LOCAL_SIGNATURE) {
      throw new Error("xlsx_zip_invalid");
    }
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const raw = buffer.subarray(dataStart, dataStart + compressedSize);

    let content: Buffer;
    if (method === 0) {
      content = Buffer.from(raw);
    } else if (method === 8) {
      content = inflateRawSync(raw, { maxOutputLength: MAX_ENTRY_BYTES });
    } else {
      throw new Error("xlsx_compression_unsupported");
    }
    totalBytes += content.length;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error("xlsx_file_too_large");
    entries.set(name, content);
  }

  return entries;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    )
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function collectTextNodes(xml: string): string {
  const parts: string[] = [];
  const regex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
  let match;
  while ((match = regex.exec(xml)) !== null) {
    parts.push(decodeXmlEntities(match[1]));
  }
  return parts.join("");
}

function parseSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  const regex = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
  let match;
  while ((match = regex.exec(xml)) !== null) {
    strings.push(collectTextNodes(match[1]));
  }
  return strings;
}

interface RawCell {
  column: number;
  value: string;
}

function columnIndex(ref: string): number {
  const letters = ref.match(/^[A-Z]+/i)?.[0]?.toUpperCase() ?? "";
  let result = 0;
  for (const char of letters) {
    result = result * 26 + (char.charCodeAt(0) - 64);
  }
  return result - 1;
}

function parseWorksheet(xml: string, sharedStrings: string[]): { rowNumber: number; cells: RawCell[] }[] {
  const rows: { rowNumber: number; cells: RawCell[] }[] = [];
  const rowRegex = /<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g;
  let rowMatch;
  let sequentialRow = 0;
  while ((rowMatch = rowRegex.exec(xml)) !== null) {
    const rowAttrs = rowMatch[0].match(/^<row([^>]*)>/)?.[1] ?? "";
    const rowAttr = rowAttrs.match(/\br="(\d+)"/)?.[1];
    sequentialRow += 1;
    const rowNumber = rowAttr ? Number(rowAttr) : sequentialRow;
    const cells: RawCell[] = [];
    const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cellMatch;
    let sequentialColumn = 0;
    while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2] ?? "";
      const ref = attrs.match(/\br="([A-Z]+\d+)"/i)?.[1];
      const column = ref ? columnIndex(ref) : sequentialColumn;
      sequentialColumn = column + 1;
      const type = attrs.match(/\bt="([^"]+)"/)?.[1] ?? "n";
      let value = "";
      if (type === "inlineStr") {
        value = collectTextNodes(inner);
      } else {
        const rawValue = inner.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)?.[1];
        if (rawValue !== undefined) {
          if (type === "s") {
            value = sharedStrings[Number(rawValue)] ?? "";
          } else if (type === "b") {
            value = rawValue.trim() === "1" ? "TRUE" : "FALSE";
          } else {
            value = decodeXmlEntities(rawValue);
          }
        }
      }
      cells.push({ column, value: value.trim() });
    }
    if (cells.some((cell) => cell.value !== "")) {
      rows.push({ rowNumber, cells });
    }
  }
  return rows;
}

/** Reads the first worksheet of an .xlsx buffer into rows of strings. */
export function parseXlsx(buffer: Buffer): TabularData {
  const entries = readZipEntries(buffer);

  const sharedXml = entries.get("xl/sharedStrings.xml")?.toString("utf8") ?? "";
  const sharedStrings = sharedXml ? parseSharedStrings(sharedXml) : [];

  const sheetNames = [...entries.keys()]
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort((a, b) => {
      const aNum = Number(a.match(/sheet(\d+)\.xml$/)?.[1] ?? 0);
      const bNum = Number(b.match(/sheet(\d+)\.xml$/)?.[1] ?? 0);
      return aNum - bNum;
    });
  if (sheetNames.length === 0) throw new Error("xlsx_worksheet_missing");

  const sheetXml = entries.get(sheetNames[0])?.toString("utf8") ?? "";
  const rawRows = parseWorksheet(sheetXml, sharedStrings);
  if (rawRows.length === 0) return { headers: [], rows: [] };

  const headerRow = rawRows[0];
  const maxColumn = Math.max(
    ...rawRows.flatMap((row) => row.cells.map((cell) => cell.column)),
  );
  const headers: string[] = [];
  for (let column = 0; column <= maxColumn; column += 1) {
    headers.push(headerRow.cells.find((cell) => cell.column === column)?.value ?? "");
  }
  // Remove trailing empty header columns.
  while (headers.length > 0 && headers[headers.length - 1] === "") headers.pop();

  const rows: TabularRow[] = [];
  for (const row of rawRows.slice(1)) {
    const cells: string[] = [];
    for (let column = 0; column < headers.length; column += 1) {
      cells.push(row.cells.find((cell) => cell.column === column)?.value ?? "");
    }
    if (cells.some((cell) => cell !== "")) {
      rows.push({ rowNumber: row.rowNumber, cells });
    }
  }
  return { headers, rows };
}
