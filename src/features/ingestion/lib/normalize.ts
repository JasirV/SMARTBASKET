import { isProductUnit, type ProductUnit } from "../../../lib/product-units";

/**
 * Text, unit, and date normalization helpers for the import pipeline.
 * All functions are pure so the same rules run in the admin UI preview,
 * the server import route, the CLI sample run, and the unit tests.
 */

const ARABIC_INDIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const EXTENDED_ARABIC_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Converts Arabic-Indic digits and separators to ASCII digits. */
export function normalizeDigits(value: string): string {
  let out = "";
  for (const char of value) {
    const arabic = ARABIC_INDIC_DIGITS.indexOf(char);
    if (arabic >= 0) {
      out += String(arabic);
      continue;
    }
    const extended = EXTENDED_ARABIC_DIGITS.indexOf(char);
    if (extended >= 0) {
      out += String(extended);
      continue;
    }
    if (char === "٫" || char === "٬") {
      out += char === "٫" ? "." : ",";
      continue;
    }
    out += char;
  }
  return out;
}

/** Trims text and collapses inner whitespace. Keeps letter case. */
export function cleanDisplayText(value: string): string {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Normalized matching key for product, brand, and flyer names.
 * - lowercases Latin letters
 * - removes Arabic diacritics and tatweel
 * - unifies alef/ya/ta-marbuta variants
 * - turns punctuation into spaces and collapses spaces
 */
export function normalizeNameKey(value: string): string {
  return cleanDisplayText(value)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىئ]/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Creates a URL slug from a product name (Latin letters and digits). */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/** Rounds a quantity to the 3 decimals the database stores. */
export function roundQuantity(value: number): number {
  return Math.round(value * 1000) / 1000;
}

const UNIT_ALIASES: Record<string, ProductUnit> = {
  // weight
  g: "g",
  gr: "g",
  grs: "g",
  gram: "g",
  grams: "g",
  جم: "g",
  غرام: "g",
  غ: "g",
  kg: "kg",
  kgs: "kg",
  kilo: "kg",
  kilos: "kg",
  kilogram: "kg",
  kilograms: "kg",
  كجم: "kg",
  كيلو: "kg",
  كيلوغرام: "kg",
  كلغ: "kg",
  // volume
  ml: "ml",
  mls: "ml",
  milliliter: "ml",
  millilitre: "ml",
  milliliters: "ml",
  millilitres: "ml",
  مل: "ml",
  ملي: "ml",
  l: "l",
  lt: "l",
  ltr: "l",
  ltrs: "l",
  liter: "l",
  litre: "l",
  liters: "l",
  litres: "l",
  لتر: "l",
  // count and packaging
  piece: "piece",
  pieces: "piece",
  pc: "piece",
  pcs: "piece",
  pce: "piece",
  حبة: "piece",
  حبات: "piece",
  قطعة: "piece",
  pack: "pack",
  packs: "pack",
  pk: "pack",
  عبوة: "pack",
  packs_: "pack",
  box: "box",
  boxes: "box",
  صندوق: "box",
  صناديق: "box",
  bag: "bag",
  bags: "bag",
  كيس: "bag",
  أكياس: "bag",
  bottle: "bottle",
  bottles: "bottle",
  زجاجة: "bottle",
  قارورة: "bottle",
  can: "can",
  cans: "can",
  علبة: "can",
  علب: "can",
  jar: "jar",
  jars: "jar",
  برطمان: "jar",
  مرطبان: "jar",
  tub: "tub",
  tubs: "tub",
  carton: "carton",
  cartons: "carton",
  كرتون: "carton",
  roll: "roll",
  rolls: "roll",
  لفة: "roll",
  رول: "roll",
};

/** Maps a unit alias to a database product unit. */
export function normalizeUnitToken(raw: string): ProductUnit | null {
  const key = normalizeDigits(raw).toLowerCase().replace(/[.\s]/g, "").trim();
  if (!key) return null;
  if (isProductUnit(key)) return key;
  return UNIT_ALIASES[key] ?? null;
}

export interface QuantityAndUnit {
  unit: ProductUnit;
  quantity: number;
}

/**
 * Normalizes one unit and quantity pair.
 * Large weights become kg (1500 g -> 1.5 kg) and large volumes become L
 * (1500 ml -> 1.5 L) so the same product matches across sources.
 */
export function normalizeQuantityUnit(
  quantityValue: string | number,
  unitValue: string,
): QuantityAndUnit | null {
  const unit = normalizeUnitToken(unitValue);
  if (!unit) return null;
  const text =
    typeof quantityValue === "number"
      ? String(quantityValue)
      : normalizeDigits(quantityValue).replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const quantity = Number(text);
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  if (quantity > 1_000_000) return null;

  if (unit === "g" && quantity >= 1000) {
    return { unit: "kg", quantity: roundQuantity(quantity / 1000) };
  }
  if (unit === "ml" && quantity >= 1000) {
    return { unit: "l", quantity: roundQuantity(quantity / 1000) };
  }
  return { unit, quantity: roundQuantity(quantity) };
}

/** Parses a size cell such as "1 L", "500 g", "30 pcs", or "١ كيلو". */
export function parseSize(raw: string): QuantityAndUnit | null {
  const text = cleanDisplayText(normalizeDigits(raw));
  const match = text.match(/^(\d+(?:[.,]\d+)?)\s*([A-Za-z\u0600-\u06FF]+)\.?$/);
  if (!match) return null;
  return normalizeQuantityUnit(match[1], match[2]);
}

/** Matching key for a product across sources: name + brand + unit + quantity. */
export function productIdentityKey(
  nameEn: string,
  brand: string | null | undefined,
  unit: string,
  quantity: number,
): string {
  return [
    normalizeNameKey(nameEn),
    normalizeNameKey(brand ?? ""),
    unit,
    String(roundQuantity(Number(quantity))),
  ].join("|");
}

/** Stable key for a name and brand, used to find priced products by name. */
export function nameBrandKey(nameEn: string, brand: string | null | undefined): string {
  return `${normalizeNameKey(nameEn)}|${normalizeNameKey(brand ?? "")}`;
}

const UAE_OFFSET = "+04:00";

function toDateOnlyParts(date: Date): { year: number; month: number; day: number } {
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function buildFromParts(
  year: number,
  month: number,
  day: number,
  kind: "from" | "to" | "instant",
): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  const date = `${year}-${pad(month)}-${pad(day)}`;
  const time = kind === "to" ? "23:59:59" : "00:00:00";
  return `${date}T${time}${UAE_OFFSET}`;
}

/**
 * Parses a date or timestamp cell into an ISO string.
 * - date-only values use UAE time (UTC+4); end dates expand to 23:59:59
 * - Excel serial numbers are accepted for date cells
 * - DD/MM/YYYY is accepted next to ISO dates
 * - timestamps without a zone are treated as UAE time
 */
export function parseDateValue(
  raw: string,
  kind: "from" | "to" | "instant",
): string | null {
  const text = cleanDisplayText(normalizeDigits(raw));
  if (!text) return null;

  // Excel serial date (for example 46387 or 46387.5).
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    const serial = Number(text);
    if (serial >= 20000 && serial <= 80000) {
      const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86_400_000);
      const parts = toDateOnlyParts(date);
      const built = buildFromParts(parts.year, parts.month, parts.day, kind);
      return built ? new Date(built).toISOString() : null;
    }
  }

  const isoDate = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoDate) {
    const built = buildFromParts(
      Number(isoDate[1]),
      Number(isoDate[2]),
      Number(isoDate[3]),
      kind,
    );
    return built ? new Date(built).toISOString() : null;
  }

  const dmy = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    const built = buildFromParts(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]), kind);
    return built ? new Date(built).toISOString() : null;
  }

  let normalized = text.replace(" ", "T");
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(normalized)) {
    normalized += UAE_OFFSET;
  }
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

/** Parses a price cell like "7.25", "AED 7.25", or "٧٫٢٥". */
export function parsePrice(raw: string): number | null {
  let text = cleanDisplayText(normalizeDigits(raw))
    .replace(/aed/gi, "")
    .replace(/د\.?\s*إ/g, "")
    .replace(/درهم/g, "")
    .replace(/\s/g, "");
  if (!text) return null;
  if (!/^[+-]?\d+(?:[.,]\d+)?$/.test(text)) return null;
  if (text.includes(",") && text.includes(".")) {
    text = text.replace(/,/g, "");
  } else if (text.includes(",")) {
    text = text.replace(",", ".");
  }
  const value = Number(text);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100) / 100;
}

/** Parses common true/false cell values. */
export function parseBoolean(raw: string): boolean | null {
  const text = cleanDisplayText(raw).toLowerCase();
  if (!text) return null;
  if (["true", "yes", "y", "1", "in stock", "active"].includes(text)) return true;
  if (["false", "no", "n", "0", "out of stock", "inactive"].includes(text)) return false;
  return null;
}

/** Compares two timestamps by instant, treating null and undefined as equal. */
export function sameTimestamp(
  first: string | null | undefined,
  second: string | null | undefined,
): boolean {
  const a = first ? Date.parse(first) : null;
  const b = second ? Date.parse(second) : null;
  if (a === null && b === null) return true;
  return a === b;
}
