import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../types/database";
import { fetchAllPages } from "../../../lib/supabase/paginate";
import type { ExistingCatalog } from "../types";

/**
 * Loads the existing catalog rows needed for import matching. Runs with the
 * signed-in admin's session client, so row-level security applies.
 * Each query is paged so imports still match correctly above 1000 rows.
 */
export async function loadExistingCatalog(
  supabase: SupabaseClient<Database>,
): Promise<ExistingCatalog> {
  const [
    productsRes,
    supermarketsRes,
    branchesRes,
    categoriesRes,
    flyersRes,
    pricesRes,
    offersRes,
  ] = await Promise.all([
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("products")
        .select(
          "id, slug, name_en, name_ar, brand, barcode, unit, quantity, category_id, description_en, description_ar, image_url",
        )
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("supermarkets")
        .select("id, slug, name_en")
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("branches")
        .select("id, supermarket_id, slug")
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("categories")
        .select("id, slug")
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("flyers")
        .select(
          "id, supermarket_id, title_en, title_ar, description_en, description_ar, status, valid_from, valid_to, cover_image_url, source_id, source_reference, source_url, published_at",
        )
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("product_prices")
        .select(
          "id, product_id, supermarket_id, branch_id, price, is_in_stock, source_id, source_reference, price_verified_at, notes",
        )
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
    fetchAllPages(async (from, to) => {
      const res = await supabase
        .from("offers")
        .select(
          "id, product_id, supermarket_id, branch_id, offer_price, regular_price, valid_from, valid_to, is_active, flyer_id, title_en, title_ar, source_id, source_reference, price_verified_at",
        )
        .order("id")
        .range(from, to);
      return { data: res.data, error: res.error };
    }),
  ]);

  for (const result of [
    productsRes,
    supermarketsRes,
    branchesRes,
    categoriesRes,
    flyersRes,
    pricesRes,
    offersRes,
  ]) {
    if (result.error) {
      throw new Error("catalog_unavailable");
    }
  }

  return {
    products: productsRes.rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      nameEn: row.name_en,
      nameAr: row.name_ar,
      brand: row.brand,
      barcode: row.barcode,
      unit: row.unit,
      quantity: Number(row.quantity),
      categoryId: row.category_id,
      descriptionEn: row.description_en,
      descriptionAr: row.description_ar,
      imageUrl: row.image_url,
    })),
    supermarkets: supermarketsRes.rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      nameEn: row.name_en,
    })),
    branches: branchesRes.rows.map((row) => ({
      id: row.id,
      supermarketId: row.supermarket_id,
      slug: row.slug,
    })),
    categories: categoriesRes.rows.map((row) => ({
      id: row.id,
      slug: row.slug,
    })),
    flyers: flyersRes.rows.map((row) => ({
      id: row.id,
      supermarketId: row.supermarket_id,
      titleEn: row.title_en,
      titleAr: row.title_ar,
      descriptionEn: row.description_en,
      descriptionAr: row.description_ar,
      status: row.status,
      validFrom: row.valid_from,
      validTo: row.valid_to,
      coverImageUrl: row.cover_image_url,
      sourceId: row.source_id,
      sourceReference: row.source_reference,
      sourceUrl: row.source_url,
      publishedAt: row.published_at,
    })),
    prices: pricesRes.rows.map((row) => ({
      id: row.id,
      productId: row.product_id,
      supermarketId: row.supermarket_id,
      branchId: row.branch_id,
      price: Number(row.price),
      isInStock: row.is_in_stock,
      sourceId: row.source_id,
      sourceReference: row.source_reference,
      verifiedAt: row.price_verified_at,
      notes: row.notes,
    })),
    offers: offersRes.rows.map((row) => ({
      id: row.id,
      productId: row.product_id,
      supermarketId: row.supermarket_id,
      branchId: row.branch_id,
      offerPrice: Number(row.offer_price),
      regularPrice: row.regular_price === null ? null : Number(row.regular_price),
      validFrom: row.valid_from,
      validTo: row.valid_to,
      isActive: row.is_active,
      flyerId: row.flyer_id,
      titleEn: row.title_en,
      titleAr: row.title_ar,
      sourceId: row.source_id,
      sourceReference: row.source_reference,
      verifiedAt: row.price_verified_at,
    })),
  };
}
