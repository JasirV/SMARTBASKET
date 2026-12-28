import { isEmirateName } from "../../../lib/emirates";
import { isProductUnit, type ProductUnit } from "../../../lib/product-units";
import {
  SEARCH_OFFER_FILTERS,
  SEARCH_PAGE_SIZE,
  SEARCH_SORTS,
  type OfferFilter,
  type SearchQuery,
  type SearchSort,
} from "../types";

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function parseSlug(value: string): string | null {
  if (!value || value.length > 80) return null;
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) ? value : null;
}

function parsePrice(value: string): number | null {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100) / 100;
}

/** Reads and validates search query parameters from the URL. */
export function parseSearchQuery(raw: RawSearchParams): SearchQuery {
  const q = firstValue(raw.q).slice(0, 100);
  const emirateRaw = firstValue(raw.emirate);
  const emirate = isEmirateName(emirateRaw) ? emirateRaw : null;
  const supermarket = parseSlug(firstValue(raw.supermarket));
  const category = parseSlug(firstValue(raw.category));
  const brandRaw = firstValue(raw.brand).slice(0, 80);
  const brand = brandRaw || null;
  const unitRaw = firstValue(raw.unit);
  const unit: ProductUnit | null = isProductUnit(unitRaw) ? unitRaw : null;

  let minPrice = parsePrice(firstValue(raw.min));
  let maxPrice = parsePrice(firstValue(raw.max));
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }

  const offerRaw = firstValue(raw.offer);
  const offer: OfferFilter = SEARCH_OFFER_FILTERS.includes(
    offerRaw as OfferFilter,
  )
    ? (offerRaw as OfferFilter)
    : "any";

  const sortRaw = firstValue(raw.sort);
  const sort: SearchSort = SEARCH_SORTS.includes(sortRaw as SearchSort)
    ? (sortRaw as SearchSort)
    : "relevance";

  const pageRaw = Number.parseInt(firstValue(raw.page), 10);
  const page =
    Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.min(pageRaw, 500) : 1;

  return {
    q,
    emirate,
    supermarket,
    category,
    brand,
    unit,
    minPrice,
    maxPrice,
    offer,
    sort,
    page,
  };
}

/**
 * Builds a clean localized search path. The next-intl router and Link add the
 * locale prefix. Page 1 and default values are left out of the URL.
 */
export function buildSearchHref(
  query: SearchQuery,
  overrides: Partial<SearchQuery> = {},
): string {
  const next = { ...query, ...overrides };
  const params = new URLSearchParams();

  const q = next.q.trim();
  if (q) params.set("q", q);
  if (next.emirate) params.set("emirate", next.emirate);
  if (next.supermarket) params.set("supermarket", next.supermarket);
  if (next.category) params.set("category", next.category);
  if (next.brand) params.set("brand", next.brand);
  if (next.unit) params.set("unit", next.unit);
  if (next.minPrice !== null) params.set("min", String(next.minPrice));
  if (next.maxPrice !== null) params.set("max", String(next.maxPrice));
  if (next.offer !== "any") params.set("offer", next.offer);
  if (next.sort !== "relevance") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));

  const queryString = params.toString();
  return queryString ? `/search?${queryString}` : "/search";
}

/** Returns how many filter controls are active (query and sort are excluded). */
export function countActiveFilters(query: SearchQuery): number {
  let count = 0;
  if (query.emirate) count += 1;
  if (query.supermarket) count += 1;
  if (query.category) count += 1;
  if (query.brand) count += 1;
  if (query.unit) count += 1;
  if (query.minPrice !== null || query.maxPrice !== null) count += 1;
  if (query.offer !== "any") count += 1;
  return count;
}

/** Returns a query with all filters cleared, keeping the search text and sort. */
export function clearFiltersQuery(query: SearchQuery): SearchQuery {
  return {
    ...query,
    emirate: null,
    supermarket: null,
    category: null,
    brand: null,
    unit: null,
    minPrice: null,
    maxPrice: null,
    offer: "any",
    page: 1,
  };
}

/**
 * Returns the page numbers to render: first, last, and a window around the
 * current page, with "ellipsis" for gaps. Avoids hundreds of buttons.
 */
export function pageWindow(
  current: number,
  totalPages: number,
  radius = 2,
): Array<number | "ellipsis"> {
  if (totalPages <= 0) return [];
  if (totalPages <= radius * 2 + 3) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const safeCurrent = Math.min(Math.max(1, current), totalPages);
  const pages = new Set<number>([1, totalPages]);
  for (
    let page = Math.max(1, safeCurrent - radius);
    page <= Math.min(totalPages, safeCurrent + radius);
    page += 1
  ) {
    pages.add(page);
  }
  const result: Array<number | "ellipsis"> = [];
  let previous = 0;
  for (const page of [...pages].sort((a, b) => a - b)) {
    if (page - previous > 1) result.push("ellipsis");
    result.push(page);
    previous = page;
  }
  return result;
}

export { SEARCH_PAGE_SIZE };
