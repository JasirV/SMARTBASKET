import type { MetadataRoute } from "next";
import { loadSeoCatalog } from "@/features/seo/data/seo-catalog";
import { buildSitemapEntries } from "@/features/seo/lib/sitemap";

/**
 * Multilingual sitemap for the public pages and the UAE SEO directory.
 * Only indexable pages with real content are included (active offers and
 * flyers only, priced products, categories with products, emirates with
 * branches or offers).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { catalog } = await loadSeoCatalog();
  return buildSitemapEntries(catalog, new Date());
}
