/**
 * Product units and normalized unit-price helpers.
 *
 * Comparable prices are normalized to one of three bases:
 * - kg (weight: g and kg)
 * - l (volume: ml and l)
 * - item (piece, pack, box, bag, bottle, can, jar, tub, carton, roll)
 *
 * Values with different bases must never be compared directly.
 */

export const PRODUCT_UNITS = [
  "piece",
  "g",
  "kg",
  "ml",
  "l",
  "pack",
  "box",
  "bag",
  "bottle",
  "can",
  "jar",
  "tub",
  "carton",
  "roll",
] as const;

export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export type UnitPriceBasis = "kg" | "l" | "item";

export function isProductUnit(value: string): value is ProductUnit {
  return (PRODUCT_UNITS as readonly string[]).includes(value);
}

const UNIT_LABELS: Record<ProductUnit, { en: string; ar: string }> = {
  piece: { en: "piece", ar: "حبة" },
  g: { en: "g", ar: "جم" },
  kg: { en: "kg", ar: "كجم" },
  ml: { en: "ml", ar: "مل" },
  l: { en: "L", ar: "لتر" },
  pack: { en: "pack", ar: "عبوة" },
  box: { en: "box", ar: "صندوق" },
  bag: { en: "bag", ar: "كيس" },
  bottle: { en: "bottle", ar: "زجاجة" },
  can: { en: "can", ar: "علبة" },
  jar: { en: "jar", ar: "برطمان" },
  tub: { en: "tub", ar: "عبوة" },
  carton: { en: "carton", ar: "كرتون" },
  roll: { en: "roll", ar: "لفة" },
};

/** Returns a short localized unit label for a product unit. */
export function unitLabel(unit: string, locale: string): string {
  if (!isProductUnit(unit)) return unit;
  return locale === "ar" ? UNIT_LABELS[unit].ar : UNIT_LABELS[unit].en;
}

/** Formats a quantity with its unit, for example "500 g" or "٣٠ حبة". */
export function formatQuantity(
  quantity: number,
  unit: string,
  locale: string,
): string {
  const amount = new Intl.NumberFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    maximumFractionDigits: 3,
  }).format(quantity);
  return `${amount} ${unitLabel(unit, locale)}`;
}

function roundUnitPrice(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export interface NormalizedUnitPrice {
  amount: number;
  basis: UnitPriceBasis;
}

/**
 * Converts a price into a comparable base price.
 *
 * Examples:
 * - 2.50 AED for 500 g -> 5.00 AED/kg
 * - 12.95 AED for 1.8 L -> 7.1944 AED/L
 * - 21.50 AED for 30 pieces -> 0.7167 AED/item
 */
export function normalizeUnitPrice(
  price: number,
  unit: string,
  quantity: number,
): NormalizedUnitPrice | null {
  if (
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    return null;
  }

  if (unit === "g" || unit === "kg") {
    const kilograms = unit === "g" ? quantity / 1000 : quantity;
    return kilograms > 0
      ? { amount: roundUnitPrice(price / kilograms), basis: "kg" }
      : null;
  }

  if (unit === "ml" || unit === "l") {
    const litres = unit === "ml" ? quantity / 1000 : quantity;
    return litres > 0
      ? { amount: roundUnitPrice(price / litres), basis: "l" }
      : null;
  }

  return { amount: roundUnitPrice(price / quantity), basis: "item" };
}

/** Returns true when two unit-price bases can be compared. */
export function canCompareUnitPrices(
  first: UnitPriceBasis,
  second: UnitPriceBasis,
): boolean {
  return first === second;
}
