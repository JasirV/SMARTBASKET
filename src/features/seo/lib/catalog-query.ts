import type { EmirateName } from "../../../lib/emirates";
import type {
  SeoBranch,
  SeoCatalog,
  SeoCategory,
  SeoFlyer,
  SeoOffer,
  SeoPriceRow,
  SeoProduct,
  SeoStore,
} from "../types";
import { EMIRATE_ENTRIES } from "./urls";

/** Pure selectors and content rules for the public SEO pages. */

export function localizeText(
  locale: string,
  nameEn: string | null | undefined,
  nameAr: string | null | undefined,
): string {
  if (locale === "ar" && nameAr) return nameAr;
  return nameEn ?? nameAr ?? "";
}

function toTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

// ---------------- Entity lookups ----------------

export function getStore(catalog: SeoCatalog, slug: string): SeoStore | null {
  return catalog.stores.find((store) => store.slug === slug) ?? null;
}

export function getBranchById(
  catalog: SeoCatalog,
  branchId: string | null,
): SeoBranch | null {
  if (!branchId) return null;
  return catalog.branches.find((branch) => branch.id === branchId) ?? null;
}

export function getBranchBySlug(
  catalog: SeoCatalog,
  storeSlug: string,
  branchSlug: string,
): SeoBranch | null {
  return (
    catalog.branches.find(
      (branch) => branch.storeSlug === storeSlug && branch.slug === branchSlug,
    ) ?? null
  );
}

export function getBranchesForStore(
  catalog: SeoCatalog,
  storeSlug: string,
): SeoBranch[] {
  return catalog.branches.filter((branch) => branch.storeSlug === storeSlug);
}

export function getCategory(
  catalog: SeoCatalog,
  slug: string,
): SeoCategory | null {
  return catalog.categories.find((category) => category.slug === slug) ?? null;
}

export function getProductBySlug(
  catalog: SeoCatalog,
  slug: string,
): SeoProduct | null {
  return catalog.products.find((product) => product.slug === slug) ?? null;
}

export function getFlyerById(
  catalog: SeoCatalog,
  flyerId: string,
): SeoFlyer | null {
  return catalog.flyers.find((flyer) => flyer.id === flyerId) ?? null;
}

export function getOfferById(
  catalog: SeoCatalog,
  offerId: string,
): SeoOffer | null {
  return catalog.offers.find((offer) => offer.id === offerId) ?? null;
}

// ---------------- Content rules ----------------

export function isFlyerActive(
  flyer: SeoFlyer,
  now: Date = new Date(),
): boolean {
  if (flyer.status !== "published") return false;
  const from = toTime(flyer.validFrom);
  const until = toTime(flyer.validTo);
  const current = now.getTime();
  return (
    from !== null && until !== null && from <= current && current <= until
  );
}

export function isOfferActive(
  offer: SeoOffer,
  flyer: SeoFlyer | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!offer.isActive) return false;
  const from = toTime(offer.validFrom);
  const until = toTime(offer.validTo);
  const current = now.getTime();
  if (from === null || until === null) return false;
  if (current < from || current > until) return false;

  if (offer.flyerId) {
    if (!flyer || flyer.status !== "published") return false;
    const flyerUntil = toTime(flyer.validTo);
    if (flyerUntil === null || flyerUntil < current) return false;
  }
  return true;
}

/** An expired offer was active (not paused) but its validity window has passed. */
export function isOfferExpired(
  offer: SeoOffer,
  flyer: SeoFlyer | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!offer.isActive) return false;
  const current = now.getTime();
  const until = toTime(offer.validTo);
  if (until !== null && until < current) return true;
  if (offer.flyerId && flyer) {
    const flyerUntil = toTime(flyer.validTo);
    if (
      flyer.status === "published" &&
      flyerUntil !== null &&
      flyerUntil < current
    ) {
      return true;
    }
  }
  return false;
}

export type OfferState = "active" | "expired" | "unavailable";

/** Resolves whether an offer is active now, expired, or not public (draft/paused/future). */
export function getOfferState(
  catalog: SeoCatalog,
  offer: SeoOffer,
  now: Date = new Date(),
): OfferState {
  const flyer = offer.flyerId ? getFlyerById(catalog, offer.flyerId) : undefined;
  if (isOfferActive(offer, flyer, now)) return "active";
  if (isOfferExpired(offer, flyer, now)) return "expired";
  return "unavailable";
}

// ---------------- Offer queries ----------------

export function getActiveOffers(
  catalog: SeoCatalog,
  now: Date = new Date(),
): SeoOffer[] {
  return catalog.offers
    .filter((offer) => {
      if (!getProductBySlug(catalog, offer.productSlug)) return false;
      if (!getStore(catalog, offer.storeSlug)) return false;
      const flyer = offer.flyerId
        ? getFlyerById(catalog, offer.flyerId)
        : undefined;
      return isOfferActive(offer, flyer, now);
    })
    .sort((a, b) => {
      const discountDiff = (b.discountPercent ?? 0) - (a.discountPercent ?? 0);
      if (discountDiff !== 0) return discountDiff;
      return a.id.localeCompare(b.id);
    });
}

export function getActiveOffersForProduct(
  catalog: SeoCatalog,
  productSlug: string,
  now: Date = new Date(),
): SeoOffer[] {
  return getActiveOffers(catalog, now).filter(
    (offer) => offer.productSlug === productSlug,
  );
}

export function getActiveOffersForStore(
  catalog: SeoCatalog,
  storeSlug: string,
  now: Date = new Date(),
): SeoOffer[] {
  return getActiveOffers(catalog, now).filter(
    (offer) => offer.storeSlug === storeSlug,
  );
}

export function getActiveOffersForFlyer(
  catalog: SeoCatalog,
  flyerId: string,
  now: Date = new Date(),
): SeoOffer[] {
  return getActiveOffers(catalog, now).filter(
    (offer) => offer.flyerId === flyerId,
  );
}

/** True when the offer is sold in the emirate: branch offers by branch, chain offers by any store branch. */
export function offerAppliesToEmirate(
  catalog: SeoCatalog,
  offer: SeoOffer,
  emirate: EmirateName,
): boolean {
  if (offer.branchId) {
    const branch = getBranchById(catalog, offer.branchId);
    return branch?.emirate.toLowerCase() === emirate.toLowerCase();
  }
  return catalog.branches.some(
    (branch) =>
      branch.storeSlug === offer.storeSlug &&
      branch.emirate.toLowerCase() === emirate.toLowerCase(),
  );
}

export function getActiveOffersForEmirate(
  catalog: SeoCatalog,
  emirate: EmirateName,
  now: Date = new Date(),
): SeoOffer[] {
  return getActiveOffers(catalog, now).filter((offer) =>
    offerAppliesToEmirate(catalog, offer, emirate),
  );
}

// ---------------- Prices ----------------

export function getPricesForProduct(
  catalog: SeoCatalog,
  productSlug: string,
): SeoPriceRow[] {
  return catalog.prices.filter((price) => price.productSlug === productSlug);
}

export function getPricesForStore(
  catalog: SeoCatalog,
  storeSlug: string,
): SeoPriceRow[] {
  return catalog.prices.filter((price) => price.storeSlug === storeSlug);
}

export interface ProductPriceSummary {
  lowestPrice: number;
  isOffer: boolean;
  offerId: string | null;
  regularPrice: number | null;
  discountPercent: number | null;
  storeCount: number;
  offerCount: number;
  lastUpdated: string;
}

interface PriceCandidate {
  price: number;
  isOffer: boolean;
  offerId: string | null;
  regularPrice: number | null;
  discountPercent: number | null;
  storeSlug: string;
  updatedAt: string;
}

/**
 * Lowest available price for a product from in-stock prices and active offers.
 * Returns null when the product has no usable price (such a page is not built).
 */
export function summarizeProductPrice(
  catalog: SeoCatalog,
  productSlug: string,
  now: Date = new Date(),
): ProductPriceSummary | null {
  const offers = getActiveOffersForProduct(catalog, productSlug, now);
  const prices = getPricesForProduct(catalog, productSlug);
  if (offers.length === 0 && prices.length === 0) return null;

  const candidates: PriceCandidate[] = [
    ...offers.map((offer) => ({
      price: offer.offerPrice,
      isOffer: true,
      offerId: offer.id,
      regularPrice: offer.regularPrice,
      discountPercent: offer.discountPercent,
      storeSlug: offer.storeSlug,
      updatedAt: offer.updatedAt,
    })),
    ...prices.map((price) => ({
      price: price.price,
      isOffer: false,
      offerId: null,
      regularPrice: null,
      discountPercent: null,
      storeSlug: price.storeSlug,
      updatedAt: price.updatedAt,
    })),
  ];

  const sorted = [...candidates].sort((a, b) => {
    if (a.price !== b.price) return a.price - b.price;
    if (a.isOffer !== b.isOffer) return a.isOffer ? -1 : 1;
    return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
  });
  const best = sorted[0];
  const lastUpdated = candidates.reduce(
    (latest, candidate) =>
      Date.parse(candidate.updatedAt) > Date.parse(latest)
        ? candidate.updatedAt
        : latest,
    candidates[0].updatedAt,
  );

  return {
    lowestPrice: best.price,
    isOffer: best.isOffer,
    offerId: best.offerId,
    regularPrice: best.regularPrice,
    discountPercent: best.discountPercent,
    storeCount: new Set(candidates.map((candidate) => candidate.storeSlug)).size,
    offerCount: offers.length,
    lastUpdated,
  };
}

export interface PricedProduct {
  product: SeoProduct;
  summary: ProductPriceSummary;
}

/** Products with at least one available price. Used for category and sitemap pages. */
export function getPricedProducts(
  catalog: SeoCatalog,
  now: Date = new Date(),
): PricedProduct[] {
  const items: PricedProduct[] = [];
  for (const product of catalog.products) {
    const summary = summarizeProductPrice(catalog, product.slug, now);
    if (summary) items.push({ product, summary });
  }
  return items.sort((a, b) =>
    localizeText("en", a.product.nameEn, a.product.nameAr).localeCompare(
      localizeText("en", b.product.nameEn, b.product.nameAr),
    ),
  );
}

// ---------------- Categories ----------------

/** Returns the category slug and all of its descendant category slugs. */
export function getCategoryDescendantSlugs(
  catalog: SeoCatalog,
  slug: string,
): Set<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const category of catalog.categories) {
    if (!category.parentSlug) continue;
    const list = childrenByParent.get(category.parentSlug) ?? [];
    list.push(category.slug);
    childrenByParent.set(category.parentSlug, list);
  }

  const result = new Set<string>([slug]);
  const stack = [slug];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const child of childrenByParent.get(current) ?? []) {
      if (!result.has(child)) {
        result.add(child);
        stack.push(child);
      }
    }
  }
  return result;
}

export function getPricedProductsInCategory(
  catalog: SeoCatalog,
  categorySlug: string,
  now: Date = new Date(),
): PricedProduct[] {
  const slugs = getCategoryDescendantSlugs(catalog, categorySlug);
  return getPricedProducts(catalog, now).filter(
    ({ product }) => product.categorySlug && slugs.has(product.categorySlug),
  );
}

/** Categories that have at least one priced product, sorted by display order. */
export function getCategoriesWithProducts(
  catalog: SeoCatalog,
  now: Date = new Date(),
): Array<{ category: SeoCategory; products: PricedProduct[] }> {
  const priced = getPricedProducts(catalog, now);
  const result: Array<{ category: SeoCategory; products: PricedProduct[] }> = [];
  for (const category of [...catalog.categories].sort(
    (a, b) => a.displayOrder - b.displayOrder,
  )) {
    const slugs = getCategoryDescendantSlugs(catalog, category.slug);
    const products = priced.filter(
      ({ product }) => product.categorySlug && slugs.has(product.categorySlug),
    );
    if (products.length > 0) result.push({ category, products });
  }
  return result;
}

// ---------------- Flyers ----------------

export function getActiveFlyers(
  catalog: SeoCatalog,
  now: Date = new Date(),
): SeoFlyer[] {
  return catalog.flyers
    .filter(
      (flyer) =>
        isFlyerActive(flyer, now) && Boolean(getStore(catalog, flyer.storeSlug)),
    )
    .sort((a, b) => Date.parse(b.validFrom) - Date.parse(a.validFrom));
}

export function getActiveFlyersForStore(
  catalog: SeoCatalog,
  storeSlug: string,
  now: Date = new Date(),
): SeoFlyer[] {
  return getActiveFlyers(catalog, now).filter(
    (flyer) => flyer.storeSlug === storeSlug,
  );
}

// ---------------- Emirates ----------------

export interface EmirateSummary {
  emirate: EmirateName;
  slug: string;
  branches: SeoBranch[];
  storeSlugs: string[];
  activeOffers: SeoOffer[];
  pricedProducts: PricedProduct[];
}

/**
 * Emirates that have real content: at least one branch or one active offer.
 * Empty emirates are left out so the site does not create thin pages.
 */
export function getEmirateSummaries(
  catalog: SeoCatalog,
  now: Date = new Date(),
): EmirateSummary[] {
  const priced = getPricedProducts(catalog, now);
  const summaries: EmirateSummary[] = [];

  for (const { slug, emirate } of EMIRATE_ENTRIES) {
    const branches = catalog.branches.filter(
      (branch) => branch.emirate.toLowerCase() === emirate.toLowerCase(),
    );
    const activeOffers = getActiveOffersForEmirate(catalog, emirate, now);
    if (branches.length === 0 && activeOffers.length === 0) continue;

    const storeSlugs = Array.from(
      new Set([
        ...branches.map((branch) => branch.storeSlug),
        ...activeOffers.map((offer) => offer.storeSlug),
      ]),
    );

    const emirateStoreSlugs = new Set(storeSlugs);
    const pricedProducts = priced.filter(({ product }) =>
      catalog.prices.some((price) => {
        if (price.productSlug !== product.slug) return false;
        if (!emirateStoreSlugs.has(price.storeSlug)) return false;
        if (price.branchId) {
          const branch = getBranchById(catalog, price.branchId);
          return branch?.emirate.toLowerCase() === emirate.toLowerCase();
        }
        return branches.some(
          (branch) => branch.storeSlug === price.storeSlug,
        );
      }) ||
      activeOffers.some((offer) => offer.productSlug === product.slug),
    );

    summaries.push({
      emirate,
      slug,
      branches,
      storeSlugs,
      activeOffers,
      pricedProducts,
    });
  }

  return summaries;
}

export function getEmirateSummary(
  catalog: SeoCatalog,
  slug: string,
  now: Date = new Date(),
): EmirateSummary | null {
  return (
    getEmirateSummaries(catalog, now).find((summary) => summary.slug === slug) ??
    null
  );
}

// ---------------- Stores ----------------

export interface StoreSummary {
  store: SeoStore;
  branches: SeoBranch[];
  activeOffers: SeoOffer[];
  pricedProducts: PricedProduct[];
  activeFlyers: SeoFlyer[];
}

export function getStoreSummary(
  catalog: SeoCatalog,
  storeSlug: string,
  now: Date = new Date(),
): StoreSummary | null {
  const store = getStore(catalog, storeSlug);
  if (!store) return null;

  const branches = getBranchesForStore(catalog, storeSlug);
  const activeOffers = getActiveOffersForStore(catalog, storeSlug, now);
  const prices = getPricesForStore(catalog, storeSlug);
  const productSlugs = new Set<string>([
    ...prices.map((price) => price.productSlug),
    ...activeOffers.map((offer) => offer.productSlug),
  ]);
  const pricedProducts = getPricedProducts(catalog, now).filter(({ product }) =>
    productSlugs.has(product.slug),
  );

  return {
    store,
    branches,
    activeOffers,
    pricedProducts,
    activeFlyers: getActiveFlyersForStore(catalog, storeSlug, now),
  };
}

/** Latest ISO date from a list of date strings, or null when none are valid. */
export function latestIso(
  values: Array<string | null | undefined>,
): string | null {
  let latest: string | null = null;
  let latestTime = -Infinity;
  for (const value of values) {
    const time = toTime(value);
    if (time !== null && time > latestTime) {
      latestTime = time;
      latest = value ?? null;
    }
  }
  return latest;
}
