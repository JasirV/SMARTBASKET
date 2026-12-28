/** Formats a price in UAE dirhams for the given locale. */
export function formatAed(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Rounds a discount to the nearest whole percent. Returns 0 for invalid input. */
export function discountPercent(price: number, regularPrice: number): number {
  if (!Number.isFinite(price) || !Number.isFinite(regularPrice)) return 0;
  if (regularPrice <= 0 || price >= regularPrice) return 0;
  return Math.round((1 - price / regularPrice) * 100);
}
