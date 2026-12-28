import { getLocale } from "next-intl/server";

import {
  SEARCH_PAGE_SIZE,
  type FilterOption,
  type SearchFilterOptions,
  type SearchQuery,
  type SearchResult,
  type SearchResultItem,
  type SearchSuccess,
} from "../types";
import { normalizeUnitPrice } from "@/lib/product-units";
import { formatQuantity } from "@/lib/product-units";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  DEMO_BRANCHES,
  DEMO_CATEGORIES,
  DEMO_PRODUCTS,
  DEMO_STORES,
  type DemoProduct,
} from "../data/demo-catalog";

function localizeName(
  locale: string,
  nameEn: string | null | undefined,
  nameAr: string | null | undefined,
): string {
  if (locale === "ar" && nameAr) return nameAr;
  return nameEn ?? nameAr ?? "";
}

function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = toNumber(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toIsoString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

async function searchWithSupabase(
  query: SearchQuery,
  locale: string,
): Promise<SearchResult | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const offset = (query.page - 1) * SEARCH_PAGE_SIZE;

  const { data, error } = await supabase.rpc("search_catalog_products", {
    p_query: query.q || null,
    p_emirate: query.emirate,
    p_supermarket: query.supermarket,
    p_category: query.category,
    p_brand: query.brand,
    p_unit: query.unit,
    p_min_price: query.minPrice,
    p_max_price: query.maxPrice,
    p_offer: query.offer,
    p_sort: query.sort,
    p_limit: SEARCH_PAGE_SIZE,
    p_offset: offset,
  });

  if (error) {
    console.error("search_catalog_products failed", error);
    return { ok: false, error: "search_failed" };
  }

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const total = rows.length > 0 ? toNumber(rows[0].total_count) : 0;

  const items: SearchResultItem[] = rows.map((row) => {
    const unit = String(row.unit);
    const quantity = toNumber(row.quantity);
    const offerPrice = toNullableNumber(row.offer_price);
    const regularPrice = toNullableNumber(row.regular_price);
    const discountPercent = toNullableNumber(row.discount_percent);
    const lowestPrice = toNumber(row.lowest_price);
    const unitPrice = toNumber(row.unit_price);
    const unitPriceBasis = String(row.unit_price_basis) as
      | "kg"
      | "l"
      | "item";
    const priceVerifiedAt = toIsoString(row.price_verified_at);
    const lastUpdated = toIsoString(row.last_updated) ?? new Date().toISOString();

    return {
      productId: String(row.product_id),
      slug: String(row.product_slug),
      nameEn: String(row.name_en),
      nameAr: String(row.name_ar),
      brand: row.brand === null ? null : String(row.brand),
      barcode: row.barcode === null ? null : String(row.barcode),
      unit: unit as SearchResultItem["unit"],
      quantity,
      quantityLabel: formatQuantity(quantity, unit, locale),
      imageUrl: row.image_url === null ? null : String(row.image_url),
      categorySlug: row.category_slug === null ? null : String(row.category_slug),
      supermarketName: localizeName(
        locale,
        String(row.supermarket_name_en),
        String(row.supermarket_name_ar),
      ),
      branchName:
        row.branch_id === null
          ? null
          : localizeName(
              locale,
              row.branch_name_en === null ? null : String(row.branch_name_en),
              row.branch_name_ar === null ? null : String(row.branch_name_ar),
            ),
      branchEmirate:
        row.branch_emirate === null ? null : String(row.branch_emirate),
      lowestPrice,
      offerPrice,
      regularPrice,
      discountPercent,
      isOffer: Boolean(row.is_offer),
      priceVerifiedAt,
      lastUpdated,
      unitPrice,
      unitPriceBasis,
      storeCount: toNumber(row.store_count),
      isDemo: Boolean(row.is_demo),
    };
  });

  // Filter options.
  const { data: filterData } = await supabase.rpc("catalog_filter_options");
  const filters = mapFilterOptions(
    (filterData ?? []) as Array<Record<string, unknown>>,
    locale,
  );

  const totalPages = Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE));

  const success: SearchSuccess = {
    ok: true,
    source: "supabase",
    isDemo: false,
    items,
    total,
    page: query.page,
    pageSize: SEARCH_PAGE_SIZE,
    totalPages,
    filters,
  };
  return success;
}

function mapFilterOptions(
  rows: Array<Record<string, unknown>>,
  locale: string,
): SearchFilterOptions {
  const supermarkets: FilterOption[] = [];
  const categories: FilterOption[] = [];
  const brands: FilterOption[] = [];
  const units: FilterOption[] = [];

  for (const row of rows) {
    const facet = String(row.facet);
    const value = String(row.value);
    const label =
      locale === "ar" ? String(row.label_ar) : String(row.label_en);
    const option = { value, label };
    if (facet === "supermarket") supermarkets.push(option);
    else if (facet === "category") categories.push(option);
    else if (facet === "brand") brands.push(option);
    else if (facet === "unit") units.push(option);
  }

  // Sort by display order already in SQL; keep insertion order.
  return { supermarkets, categories, brands, units };
}

// ---------------- Demo search ----------------

interface DemoCandidate {
  product: DemoProduct;
  supermarketSlug: string;
  branchId: string | null;
  branchEmirate: string | null;
  isOffer: boolean;
  effectivePrice: number;
  offerPrice: number | null;
  regularPrice: number | null;
  discountPercent: number | null;
  priceVerifiedAt: string | null;
  candidateUpdatedAt: string;
  displayOrder: number;
  isDemo: boolean;
}

function storeBySlug(slug: string) {
  return DEMO_STORES.find((s) => s.slug === slug);
}

function branchById(id: string | null) {
  if (!id) return null;
  return DEMO_BRANCHES.find((b) => b.id === id) ?? null;
}

function categoryChildrenMap() {
  const map = new Map<string, string[]>();
  for (const c of DEMO_CATEGORIES) {
    if (c.parentSlug) {
      const list = map.get(c.parentSlug) ?? [];
      list.push(c.slug);
      map.set(c.parentSlug, list);
    }
  }
  return map;
}

function categoryDescendants(slug: string): Set<string> {
  const result = new Set<string>([slug]);
  const children = categoryChildrenMap();
  const stack = [slug];
  while (stack.length) {
    const cur = stack.pop()!;
    const ch = children.get(cur) ?? [];
    for (const c of ch) {
      if (!result.has(c)) {
        result.add(c);
        stack.push(c);
      }
    }
  }
  return result;
}

function matchesQuery(product: DemoProduct, q: string): boolean {
  if (!q) return true;
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const fields = [
    product.nameEn,
    product.nameAr,
    product.brand ?? "",
    product.barcode ?? "",
    product.categorySlug,
  ];
  const cat = DEMO_CATEGORIES.find((c) => c.slug === product.categorySlug);
  if (cat) {
    fields.push(cat.nameEn, cat.nameAr);
  }
  if (fields.some((f) => f.toLowerCase().includes(needle))) return true;

  // supermarket and branch names
  const slugs = new Set<string>();
  for (const p of product.prices) slugs.add(p.supermarketSlug);
  for (const o of product.offers) slugs.add(o.supermarketSlug);
  for (const slug of slugs) {
    const store = storeBySlug(slug);
    if (!store) continue;
    if (store.nameEn.toLowerCase().includes(needle) || store.nameAr.includes(needle))
      return true;
    for (const b of store.branches) {
      if (b.nameEn.toLowerCase().includes(needle) || b.nameAr.includes(needle))
        return true;
    }
  }
  return false;
}

function demoCandidateRows(query: SearchQuery): DemoCandidate[] {
  const rows: DemoCandidate[] = [];
  for (const product of DEMO_PRODUCTS) {
    for (const price of product.prices) {
      const store = storeBySlug(price.supermarketSlug);
      if (!store) continue;
      const branch = branchById(price.branchId);
      const branchEmirate = branch ? branch.emirate : null;

      // emirate filter
      if (query.emirate) {
        if (price.branchId) {
          if (branchEmirate !== query.emirate) continue;
        } else {
          // chain-wide: need store has branch in emirate
          const hasBranch = store.branches.some((b) => b.emirate === query.emirate);
          if (!hasBranch) continue;
        }
      }
      if (query.supermarket && price.supermarketSlug !== query.supermarket) continue;

      rows.push({
        product,
        supermarketSlug: price.supermarketSlug,
        branchId: price.branchId,
        branchEmirate,
        isOffer: false,
        effectivePrice: price.price,
        offerPrice: null,
        regularPrice: null,
        discountPercent: null,
        priceVerifiedAt: price.verifiedAt,
        candidateUpdatedAt: price.updatedAt,
        displayOrder: store.displayOrder,
        isDemo: true,
      });
    }

    for (const offer of product.offers) {
      const store = storeBySlug(offer.supermarketSlug);
      if (!store) continue;
      const branch = branchById(offer.branchId);
      const branchEmirate = branch ? branch.emirate : null;

      if (query.emirate) {
        if (offer.branchId) {
          if (branchEmirate !== query.emirate) continue;
        } else {
          const hasBranch = store.branches.some((b) => b.emirate === query.emirate);
          if (!hasBranch) continue;
        }
      }
      if (query.supermarket && offer.supermarketSlug !== query.supermarket) continue;

      const discount =
        offer.regularPrice > 0 && offer.regularPrice > offer.offerPrice
          ? Math.round(
              ((offer.regularPrice - offer.offerPrice) / offer.regularPrice) * 100,
            )
          : null;

      rows.push({
        product,
        supermarketSlug: offer.supermarketSlug,
        branchId: offer.branchId,
        branchEmirate,
        isOffer: true,
        effectivePrice: offer.offerPrice,
        offerPrice: offer.offerPrice,
        regularPrice: offer.regularPrice,
        discountPercent: discount,
        priceVerifiedAt: offer.verifiedAt,
        candidateUpdatedAt: offer.updatedAt,
        displayOrder: store.displayOrder,
        isDemo: true,
      });
    }
  }

  return rows;
}

function demoSearch(query: SearchQuery, locale: string): SearchSuccess {
  // Product-level filters
  const categorySet = query.category
    ? categoryDescendants(query.category)
    : null;

  // candidate rows (scope-filtered)
  const allRows = demoCandidateRows(query);

  // matched products
  const products = DEMO_PRODUCTS.filter((p) => {
    if (!p) return false;
    if (query.category && !(categorySet?.has(p.categorySlug))) return false;
    if (query.brand && (p.brand ?? "").toLowerCase() !== query.brand.toLowerCase())
      return false;
    if (query.unit && p.unit !== query.unit) return false;
    if (!matchesQuery(p, query.q)) return false;
    // supermarket/brand text search? SQL also matches supermarket/branch names; our candidate rows include them but product-level filter may exclude if no candidate. We'll keep product if has candidates.
    return true;
  });

  // For each product, check has in-scope candidates
  const productCandidates = new Map<string, DemoCandidate[]>();
  for (const row of allRows) {
    const list = productCandidates.get(row.product.id) ?? [];
    list.push(row);
    productCandidates.set(row.product.id, list);
  }

  // Filter products that have candidates
  const matched = products.filter((p) => productCandidates.has(p.id));

  // Apply price range and offer filter per product using best candidate? SQL applies to final (best) effective price. We'll filter products whose best candidate meets criteria. But need compute best first.
  const finalProducts: Array<{
    product: DemoProduct;
    best: DemoCandidate;
    storeCount: number;
    hasOffer: boolean;
  }> = [];

  for (const p of matched) {
    const cands = productCandidates.get(p.id)!;
    // best by effective price asc, isOffer desc, displayOrder, branchEmirate, branchId nulls last, supermarket
    const sorted = [...cands].sort((a, b) => {
      if (a.effectivePrice !== b.effectivePrice) return a.effectivePrice - b.effectivePrice;
      if (a.isOffer !== b.isOffer) return a.isOffer ? -1 : 1;
      if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
      const ae = a.branchEmirate ?? "";
      const be = b.branchEmirate ?? "";
      if (ae !== be) return ae.localeCompare(be);
      if ((a.branchId === null) !== (b.branchId === null))
        return a.branchId === null ? 1 : -1;
      return a.supermarketSlug.localeCompare(b.supermarketSlug);
    });
    const best = sorted[0];
    const hasOffer = cands.some((c) => c.isOffer);

    // price range filter on best effective price
    if (query.minPrice !== null && best.effectivePrice < query.minPrice) continue;
    if (query.maxPrice !== null && best.effectivePrice > query.maxPrice) continue;
    if (query.offer === "with" && !hasOffer) continue;
    if (query.offer === "without" && hasOffer) continue;

    finalProducts.push({
      product: p,
      best,
      storeCount: new Set(cands.map((c) => c.supermarketSlug)).size,
      hasOffer,
    });
  }

  // Relevance score
  function relevance(p: DemoProduct): number {
    if (!query.q) return 0;
    const needle = query.q.trim().toLowerCase();
    let score = 0;
    if (p.nameEn.toLowerCase().includes(needle)) score += 1;
    if (p.nameAr.toLowerCase().includes(needle)) score += 1;
    if (p.brand && p.brand.toLowerCase().includes(needle)) score += 0.5;
    if (p.barcode && p.barcode.includes(needle)) score += 0.5;
    const cat = DEMO_CATEGORIES.find((c) => c.slug === p.categorySlug);
    if (cat && (cat.nameEn.toLowerCase().includes(needle) || cat.nameAr.includes(needle)))
      score += 0.25;
    return score;
  }

  // Sort
  const sortedFinal = [...finalProducts].sort((a, b) => {
    const pa = a.product;
    const pb = b.product;
    switch (query.sort) {
      case "lowest_price":
        return a.best.effectivePrice - b.best.effectivePrice;
      case "highest_price":
        return b.best.effectivePrice - a.best.effectivePrice;
      case "largest_discount":
        return (b.best.discountPercent ?? 0) - (a.best.discountPercent ?? 0);
      case "recently_updated":
        return (
          new Date(b.best.candidateUpdatedAt).getTime() -
          new Date(a.best.candidateUpdatedAt).getTime()
        );
      case "relevance":
      default: {
        const ra = relevance(pa);
        const rb = relevance(pb);
        if (rb !== ra) return rb - ra;
        if (a.hasOffer !== b.hasOffer) return a.hasOffer ? -1 : 1;
        return pa.nameEn.localeCompare(pb.nameEn);
      }
    }
  });

  const total = sortedFinal.length;
  const offset = (query.page - 1) * SEARCH_PAGE_SIZE;
  const pageItems = sortedFinal.slice(offset, offset + SEARCH_PAGE_SIZE);

  const items: SearchResultItem[] = pageItems.map(({ product, best, storeCount }) => {
    const unit = product.unit;
    const quantity = product.quantity;
    const np = normalizeUnitPrice(best.effectivePrice, unit, quantity);
    const store = storeBySlug(best.supermarketSlug)!;
    const branch = branchById(best.branchId);

    return {
      productId: product.id,
      slug: product.slug,
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      brand: product.brand,
      barcode: product.barcode,
      unit: unit as SearchResultItem["unit"],
      quantity,
      quantityLabel: formatQuantity(quantity, unit, locale),
      imageUrl: null,
      categorySlug: product.categorySlug,
      supermarketName: localizeName(
        locale,
        store.nameEn,
        store.nameAr,
      ),
      branchName: branch
        ? localizeName(locale, branch.nameEn, branch.nameAr)
        : null,
      branchEmirate: best.branchEmirate,
      lowestPrice: best.effectivePrice,
      offerPrice: best.offerPrice,
      regularPrice: best.regularPrice,
      discountPercent: best.discountPercent,
      isOffer: best.isOffer,
      priceVerifiedAt: best.priceVerifiedAt,
      lastUpdated: best.candidateUpdatedAt,
      unitPrice: np?.amount ?? 0,
      unitPriceBasis: (np?.basis ?? "item") as "kg" | "l" | "item",
      storeCount,
      isDemo: true,
    };
  });

  // Filter options
  const supermarkets: FilterOption[] = DEMO_STORES.map((s) => ({
    value: s.slug,
    label: localizeName(locale, s.nameEn, s.nameAr),
  }));
  const categories: FilterOption[] = DEMO_CATEGORIES.map((c) => ({
    value: c.slug,
    label: localizeName(locale, c.nameEn, c.nameAr),
  }));
  const brands: FilterOption[] = Array.from(
    new Set(DEMO_PRODUCTS.map((p) => p.brand).filter(Boolean) as string[]),
  )
    .sort()
    .map((b) => ({ value: b, label: b }));
  const units: FilterOption[] = Array.from(
    new Set(DEMO_PRODUCTS.map((p) => p.unit)),
  )
    .sort()
    .map((u) => ({ value: u, label: u }));

  const totalPages = Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE));

  return {
    ok: true,
    source: "demo",
    isDemo: true,
    items,
    total,
    page: query.page,
    pageSize: SEARCH_PAGE_SIZE,
    totalPages,
    filters: { supermarkets, categories, brands, units },
  };
}

export async function searchCatalog(
  query: SearchQuery,
): Promise<SearchResult> {
  const locale = await getLocale();
  const supabaseResult = await searchWithSupabase(query, locale);
  if (supabaseResult) return supabaseResult;
  return demoSearch(query, locale);
}
