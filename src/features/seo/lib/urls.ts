import type { EmirateName } from "../../../lib/emirates";

/** Locales used by the public SEO routes. Keep in sync with src/i18n/routing.ts. */
export const SEO_LOCALES = ["en", "ar"] as const;
export type SeoLocale = (typeof SEO_LOCALES)[number];

/**
 * Emirate URL slugs. Static path segments stay in Latin letters in both
 * locales, so Arabic URLs look like /ar/uae/products/<slug>.
 */
export const EMIRATE_ENTRIES: ReadonlyArray<{
  slug: string;
  emirate: EmirateName;
}> = [
  { slug: "dubai", emirate: "Dubai" },
  { slug: "abu-dhabi", emirate: "Abu Dhabi" },
  { slug: "sharjah", emirate: "Sharjah" },
  { slug: "ajman", emirate: "Ajman" },
  { slug: "umm-al-quwain", emirate: "Umm Al Quwain" },
  { slug: "ras-al-khaimah", emirate: "Ras Al Khaimah" },
  { slug: "fujairah", emirate: "Fujairah" },
];

export function emirateFromSlug(slug: string): EmirateName | null {
  return EMIRATE_ENTRIES.find((entry) => entry.slug === slug)?.emirate ?? null;
}

export function emirateToSlug(emirate: string): string | null {
  const match = EMIRATE_ENTRIES.find(
    (entry) => entry.emirate.toLowerCase() === emirate.toLowerCase(),
  );
  return match?.slug ?? null;
}

/** Site-relative SEO paths without a locale prefix. */
export const seoPaths = {
  uae: () => "/uae",
  offers: () => "/uae/offers",
  offer: (offerId: string) => `/uae/offers/${encodeURIComponent(offerId)}`,
  emirate: (slug: string) => `/uae/${slug}`,
  emirateOffers: (slug: string) => `/uae/${slug}/offers`,
  product: (slug: string) => `/uae/products/${encodeURIComponent(slug)}`,
  category: (slug: string) => `/uae/categories/${encodeURIComponent(slug)}`,
  supermarket: (slug: string) =>
    `/uae/supermarkets/${encodeURIComponent(slug)}`,
  branch: (storeSlug: string, branchSlug: string) =>
    `/uae/supermarkets/${encodeURIComponent(storeSlug)}/branches/${encodeURIComponent(branchSlug)}`,
  flyer: (flyerId: string) => `/uae/flyers/${encodeURIComponent(flyerId)}`,
};

/** Adds the locale prefix to a site-relative path. Empty path means the home page. */
export function seoLocalePath(locale: string, path = ""): string {
  const clean = path.replace(/^\/+/, "");
  return clean ? `/${locale}/${clean}` : `/${locale}`;
}
