import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { getSupabaseConfig } from "../../../lib/supabase/config";
import { fetchAllPages } from "../../../lib/supabase/paginate";
import type { Database } from "../../../types/database";
import { buildDemoSeoCatalog } from "./demo-seo";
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
import type { EmirateName } from "../../../lib/emirates";
import type { ProductUnit } from "../../../lib/product-units";

function emptyCatalog(): SeoCatalog {
  return {
    stores: [],
    branches: [],
    categories: [],
    products: [],
    prices: [],
    offers: [],
    flyers: [],
  };
}

function openingHoursText(value: unknown): string | null {
  if (typeof value === "string") return value;
  return null;
}

function nullableText(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function num(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function nullableNum(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = num(value, Number.NaN);
  return Number.isFinite(parsed) ? parsed : null;
}

function roundDiscount(
  offerPrice: number,
  regularPrice: number | null,
): number | null {
  if (
    regularPrice === null ||
    regularPrice <= 0 ||
    regularPrice <= offerPrice
  ) {
    return null;
  }
  return Math.round(((regularPrice - offerPrice) / regularPrice) * 100 * 100) / 100;
}

async function loadFromSupabase(
  url: string,
  anonKey: string,
): Promise<SeoCatalog | null> {
  const supabase = createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [
    storesRes,
    branchesRes,
    mapsRes,
    categoriesRes,
    productsRes,
    pricesRes,
    offersRes,
    flyersRes,
  ] = await Promise.all([
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("supermarkets")
        .select(
          "id, slug, name_en, name_ar, description_en, description_ar, website_url, logo_url, display_order, is_active",
        )
        .eq("is_active", true)
        .order("display_order")
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("branches")
        .select(
          "id, supermarket_id, slug, name_en, name_ar, emirate, area, address_line, latitude, longitude, phone, opening_hours, is_active",
        )
        .eq("is_active", true)
        .order("name_en")
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("store_maps")
        .select("branch_id")
        .eq("is_active", true)
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("categories")
        .select("id, parent_id, slug, name_en, name_ar, display_order, is_active")
        .eq("is_active", true)
        .order("display_order")
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("products")
        .select(
          "id, category_id, slug, name_en, name_ar, brand, barcode, unit, quantity, image_url, description_en, description_ar, updated_at, is_active",
        )
        .eq("is_active", true)
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("product_prices")
        .select(
          "id, product_id, supermarket_id, branch_id, price, is_in_stock, price_verified_at, updated_at, source_url",
        )
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("offers")
        .select(
          "id, product_id, supermarket_id, branch_id, flyer_id, title_en, title_ar, offer_price, regular_price, discount_percent, valid_from, valid_to, is_active, price_verified_at, updated_at, source_url",
        )
        .eq("is_active", true)
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("flyers")
        .select(
          "id, supermarket_id, title_en, title_ar, description_en, description_ar, status, valid_from, valid_to, cover_image_url, source_url, updated_at",
        )
        .eq("status", "published")
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
  ]);

  const firstError =
    storesRes.error ??
    branchesRes.error ??
    mapsRes.error ??
    categoriesRes.error ??
    productsRes.error ??
    pricesRes.error ??
    offersRes.error ??
    flyersRes.error;
  if (firstError) {
    console.error("SEO catalog load failed", firstError);
    return null;
  }

  // Flyer pages are fetched in chunks so the URL does not get too long.
  const flyerIds = flyersRes.rows.map((flyer) => flyer.id);
  const flyerIdChunks: string[][] = [];
  for (let i = 0; i < flyerIds.length; i += 100) {
    flyerIdChunks.push(flyerIds.slice(i, i + 100));
  }
  const pagesResults = await Promise.all(
    flyerIdChunks.map((chunk) =>
      fetchAllPages(async (from, to) => {
        const res = await supabase
          .from("flyer_pages")
          .select("flyer_id, page_number, image_url, width_px, height_px")
          .in("flyer_id", chunk)
          .order("flyer_id")
          .order("page_number")
          .range(from, to);
        return { data: res.data, error: res.error };
      }),
    ),
  );
  const pagesError = pagesResults.find((result) => result.error)?.error ?? null;
  if (pagesError) {
    console.error("SEO flyer pages load failed", pagesError);
    return null;
  }
  const pageRows = pagesResults.flatMap((result) => result.rows);

  const storesById = new Map(
    storesRes.rows.map((store) => [store.id, store]),
  );
  const storeSlugById = new Map(
    storesRes.rows.map((store) => [store.id, store.slug]),
  );
  const branchSlugById = new Map(
    branchesRes.rows.map((branch) => [branch.id, branch.slug]),
  );
  const categorySlugById = new Map(
    categoriesRes.rows.map((category) => [category.id, category.slug]),
  );
  const productSlugById = new Map(
    productsRes.rows.map((product) => [product.id, product.slug]),
  );

  const mappedBranches = new Set(mapsRes.rows.map((row) => row.branch_id));
  const branches: SeoBranch[] = [];
  for (const branch of branchesRes.rows) {
    const storeSlug = storeSlugById.get(branch.supermarket_id);
    if (!storeSlug) continue;
    branches.push({
      id: branch.id,
      storeSlug,
      slug: branch.slug,
      nameEn: branch.name_en,
      nameAr: branch.name_ar,
      emirate: branch.emirate as EmirateName,
      area: nullableText(branch.area),
      addressLine: nullableText(branch.address_line),
      latitude: branch.latitude,
      longitude: branch.longitude,
      phone: nullableText(branch.phone),
      openingHours: openingHoursText(branch.opening_hours),
      hasIndoorMap: mappedBranches.has(branch.id),
    });
  }

  const categoryRows = categoriesRes.rows;
  const categories: SeoCategory[] = categoryRows.map((category) => ({
    slug: category.slug,
    parentSlug: category.parent_id
      ? (categorySlugById.get(category.parent_id) ?? null)
      : null,
    nameEn: category.name_en,
    nameAr: category.name_ar,
    displayOrder: category.display_order,
  }));

  const products: SeoProduct[] = productsRes.rows.map((product) => ({
    id: product.id,
    slug: product.slug,
    categorySlug: product.category_id
      ? (categorySlugById.get(product.category_id) ?? null)
      : null,
    nameEn: product.name_en,
    nameAr: product.name_ar,
    brand: nullableText(product.brand),
    barcode: nullableText(product.barcode),
    unit: product.unit as ProductUnit,
    quantity: product.quantity,
    imageUrl: nullableText(product.image_url),
    descriptionEn: nullableText(product.description_en),
    descriptionAr: nullableText(product.description_ar),
    updatedAt: product.updated_at,
  }));

  const stores: SeoStore[] = storesRes.rows.map((store) => ({
    id: store.id,
    slug: store.slug,
    nameEn: store.name_en,
    nameAr: store.name_ar,
    descriptionEn: nullableText(store.description_en),
    descriptionAr: nullableText(store.description_ar),
    websiteUrl: nullableText(store.website_url),
    logoUrl: nullableText(store.logo_url),
    displayOrder: store.display_order,
  }));

  const prices: SeoPriceRow[] = [];
  for (const price of pricesRes.rows) {
    if (!price.is_in_stock) continue;
    const productSlug = productSlugById.get(price.product_id);
    const storeSlug = storeSlugById.get(price.supermarket_id);
    if (!productSlug || !storeSlug) continue;
    if (price.branch_id && !branchSlugById.has(price.branch_id)) continue;
    prices.push({
      id: price.id,
      productSlug,
      storeSlug,
      branchId: price.branch_id,
      price: num(price.price),
      updatedAt: price.updated_at,
      verifiedAt: price.price_verified_at,
      sourceUrl: nullableText(price.source_url),
    });
  }

  const flyers: SeoFlyer[] = flyersRes.rows.map((flyer) => {
    const storeSlug = storeSlugById.get(flyer.supermarket_id);
    return {
      id: flyer.id,
      storeSlug: storeSlug ?? "",
      titleEn: flyer.title_en,
      titleAr: flyer.title_ar,
      descriptionEn: nullableText(flyer.description_en),
      descriptionAr: nullableText(flyer.description_ar),
      status: flyer.status as SeoFlyer["status"],
      validFrom: flyer.valid_from,
      validTo: flyer.valid_to,
      coverImageUrl: nullableText(flyer.cover_image_url),
      sourceUrl: nullableText(flyer.source_url),
      updatedAt: flyer.updated_at,
      pages: [],
    };
  });
  const flyersById = new Map(flyers.map((flyer) => [flyer.id, flyer]));
  for (const page of pageRows) {
    const flyer = flyersById.get(page.flyer_id);
    if (!flyer) continue;
    flyer.pages.push({
      pageNumber: page.page_number,
      imageUrl: nullableText(page.image_url),
      widthPx: nullableNum(page.width_px),
      heightPx: nullableNum(page.height_px),
    });
  }

  const offers: SeoOffer[] = [];
  for (const offer of offersRes.rows) {
    const productSlug = productSlugById.get(offer.product_id);
    const storeSlug = storeSlugById.get(offer.supermarket_id);
    if (!productSlug || !storeSlug) continue;
    if (!storesById.has(offer.supermarket_id)) continue;
    if (offer.branch_id && !branchSlugById.has(offer.branch_id)) continue;
    const offerPrice = num(offer.offer_price);
    const regularPrice = nullableNum(offer.regular_price);
    offers.push({
      id: offer.id,
      productSlug,
      storeSlug,
      branchId: offer.branch_id,
      flyerId: offer.flyer_id,
      titleEn: nullableText(offer.title_en),
      titleAr: nullableText(offer.title_ar),
      offerPrice,
      regularPrice,
      discountPercent:
        nullableNum(offer.discount_percent) ??
        roundDiscount(offerPrice, regularPrice),
      validFrom: offer.valid_from,
      validTo: offer.valid_to,
      isActive: offer.is_active,
      updatedAt: offer.updated_at,
      verifiedAt: offer.price_verified_at,
      sourceUrl: nullableText(offer.source_url),
    });
  }

  return {
    stores,
    branches,
    categories,
    products,
    prices,
    offers: offers.filter((offer) => offer.storeSlug),
    flyers: flyers.filter((flyer) => flyer.storeSlug),
  };
}

/**
 * Loads the public catalog for SEO pages.
 * Uses an anonymous Supabase client (no cookies) so it also works in the
 * sitemap. Falls back to demo data when Supabase is not configured.
 */
export async function loadSeoCatalog(): Promise<{
  catalog: SeoCatalog;
  demo: boolean;
}> {
  const config = getSupabaseConfig();
  if (!config) {
    return { catalog: buildDemoSeoCatalog(), demo: true };
  }

  try {
    const catalog = await loadFromSupabase(config.url, config.anonKey);
    if (!catalog) return { catalog: emptyCatalog(), demo: false };
    return { catalog, demo: false };
  } catch (error) {
    console.error("SEO catalog load failed", error);
    return { catalog: emptyCatalog(), demo: false };
  }
}

/** Request-deduplicated loader for pages and generateMetadata. */
export const getSeoCatalog = cache(loadSeoCatalog);
