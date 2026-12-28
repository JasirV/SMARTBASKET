/** Date formatting helpers for the SEO pages (UAE time zone). */

function toDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "19 Dec 2026" in the given locale. */
export function formatSeoDate(
  value: string | null | undefined,
  locale: string,
): string {
  const date = toDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    dateStyle: "medium",
    timeZone: "Asia/Dubai",
  }).format(date);
}

/** "19 Dec 2026, 12:00" in the given locale. */
export function formatSeoDateTime(
  value: string | null | undefined,
  locale: string,
): string {
  const date = toDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dubai",
  }).format(date);
}
