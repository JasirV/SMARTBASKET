import type { MetadataRoute } from "next";
import { getSiteUrl } from "../../../lib/site";
import type { SeoCatalog } from "../types";
import {
  getActiveFlyers,
  getActiveOffers,
  getActiveOffersForStore,
  getCategoriesWithProducts,
  getEmirateSummaries,
  getPricedProducts,
  getPricesForStore,
  getStoreSummary,
  latestIso,
} from "./catalog-query";
import { SEO_LOCALES, seoLocalePath, seoPaths } from "./urls";

type ChangeFrequency = NonNullable<
  MetadataRoute.Sitemap[number]["changeFrequency"]
>;

interface SitemapPath {
  path: string;
  priority: number;
  changeFrequency: ChangeFrequency;
  lastModified: string | null;
}

/**
 * Builds the multilingual sitemap from the public catalog.
 *
 * Only indexable pages with real content are included:
 * - active offers only (expired, paused, and future offers are skipped);
 * - active flyers only;
 * - priced products, categories with priced products, and stores with content;
 * - emirates that have a branch or an active offer.
 * Search, cart, and interactive store map pages are excluded (noindex).
 */
export function buildSitemapEntries(
  catalog: SeoCatalog,
  now: Date = new Date(),
): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const paths = new Map<string, SitemapPath>();

  function add(
    path: string,
    priority: number,
    changeFrequency: ChangeFrequency = "weekly",
    lastModified?: string | null,
  ): void {
    const existing = paths.get(path);
    if (!existing) {
      paths.set(path, {
        path,
        priority,
        changeFrequency,
        lastModified: lastModified ?? null,
      });
      return;
    }
    paths.set(path, {
      ...existing,
      priority: Math.max(existing.priority, priority),
      lastModified: latestIso([existing.lastModified, lastModified]),
    });
  }

  // Static public pages.
  add("", 1, "daily");
  add("/uae", 0.8, "daily");
  add("/login", 0.2, "monthly");
  add("/register", 0.2, "monthly");

  // Priced products and categories with priced products.
  const priced = getPricedProducts(catalog, now);
  for (const { product, summary } of priced) {
    add(
      seoPaths.product(product.slug),
      0.7,
      "weekly",
      latestIso([product.updatedAt, summary.lastUpdated]),
    );
  }
  for (const { category, products } of getCategoriesWithProducts(catalog, now)) {
    add(
      seoPaths.category(category.slug),
      0.6,
      "weekly",
      latestIso(
        products.flatMap(({ product, summary }) => [
          product.updatedAt,
          summary.lastUpdated,
        ]),
      ),
    );
  }

  // Active offers (never expired, paused, or future offers).
  const activeOffers = getActiveOffers(catalog, now);
  if (activeOffers.length > 0) {
    add(
      seoPaths.offers(),
      0.9,
      "daily",
      latestIso(activeOffers.map((offer) => offer.updatedAt)),
    );
    for (const offer of activeOffers) {
      add(seoPaths.offer(offer.id), 0.6, "daily", offer.updatedAt);
    }
  }

  // Stores with branches or offers, and their branches.
  for (const store of catalog.stores) {
    const summary = getStoreSummary(catalog, store.slug, now);
    if (!summary) continue;
    if (
      summary.branches.length === 0 &&
      summary.activeOffers.length === 0 &&
      summary.pricedProducts.length === 0
    ) {
      continue;
    }
    const storePrices = getPricesForStore(catalog, store.slug);
    const storeOffers = getActiveOffersForStore(catalog, store.slug, now);
    add(
      seoPaths.supermarket(store.slug),
      0.7,
      "weekly",
      latestIso([
        ...storePrices.map((price) => price.updatedAt),
        ...storeOffers.map((offer) => offer.updatedAt),
      ]),
    );
  }
  for (const branch of catalog.branches) {
    add(seoPaths.branch(branch.storeSlug, branch.slug), 0.5, "monthly");
  }

  // Emirates with real content, plus emirate offer pages when offers exist.
  for (const summary of getEmirateSummaries(catalog, now)) {
    add(
      seoPaths.emirate(summary.slug),
      0.7,
      "weekly",
      latestIso(summary.activeOffers.map((offer) => offer.updatedAt)),
    );
    if (summary.activeOffers.length > 0) {
      add(
        seoPaths.emirateOffers(summary.slug),
        0.7,
        "daily",
        latestIso(summary.activeOffers.map((offer) => offer.updatedAt)),
      );
    }
  }

  // Active flyers only.
  for (const flyer of getActiveFlyers(catalog, now)) {
    add(seoPaths.flyer(flyer.id), 0.5, "weekly", flyer.updatedAt);
  }

  const entries: MetadataRoute.Sitemap = [];
  for (const item of paths.values()) {
    const enUrl = `${base}${seoLocalePath("en", item.path)}`;
    const arUrl = `${base}${seoLocalePath("ar", item.path)}`;
    const languages: Record<string, string> = {
      en: enUrl,
      ar: arUrl,
      "x-default": enUrl,
    };
    const parsedTime = item.lastModified ? Date.parse(item.lastModified) : Number.NaN;
    const lastModified = Number.isFinite(parsedTime)
      ? new Date(parsedTime)
      : undefined;

    for (const locale of SEO_LOCALES) {
      entries.push({
        url: locale === "en" ? enUrl : arUrl,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: item.changeFrequency,
        priority: item.priority,
        alternates: { languages },
      });
    }
  }
  return entries;
}
