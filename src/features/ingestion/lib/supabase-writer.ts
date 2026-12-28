import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../types/database";
import type {
  ImportRecordContext,
  ImportWriter,
  NormalizedFlyer,
  NormalizedOffer,
  NormalizedPrice,
  NormalizedProduct,
  PreviewRecord,
} from "../types";

type Tables = Database["public"]["Tables"];

/**
 * Supabase-backed writer used by the admin import route. Runs with the
 * signed-in user's session client, so RLS checks the user's permissions.
 * Database triggers copy price changes into price_history.
 */
export function createSupabaseImportWriter(
  supabase: SupabaseClient<Database>,
): ImportWriter {
  async function saveRow(
    table: "products" | "product_prices" | "offers" | "flyers",
    mode: "create" | "update",
    targetId: string | null,
    insertRow: Record<string, unknown>,
    updateRow: Record<string, unknown>,
    label: string,
  ): Promise<{ id: string }> {
    if (mode === "create") {
      const result = await supabase
        .from(table)
        .insert(insertRow as never)
        .select("id")
        .single();
      if (result.error || !result.data) {
        throw new Error(result.error?.message ?? `${label} could not be created.`);
      }
      return { id: (result.data as { id: string }).id };
    }
    if (!targetId) throw new Error(`${label} id is missing for an update.`);
    const result = await supabase
      .from(table)
      .update(updateRow as never)
      .eq("id", targetId)
      .select("id")
      .single();
    if (result.error || !result.data) {
      throw new Error(result.error?.message ?? `${label} could not be updated.`);
    }
    return { id: (result.data as { id: string }).id };
  }

  return {
    async apply(record: PreviewRecord, context: ImportRecordContext) {
      const mode = record.action === "create" ? "create" : "update";

      if (context.dataset === "products") {
        const data = record.data as NormalizedProduct;
        const row: Tables["products"]["Insert"] = {
          slug: data.slug ?? "product",
          name_en: data.nameEn,
          name_ar: data.nameAr,
          brand: data.brand,
          barcode: data.barcode,
          category_id: record.resolved.categoryId ?? null,
          unit: data.unit,
          quantity: data.quantity,
          description_en: data.descriptionEn,
          description_ar: data.descriptionAr,
          image_url: data.imageUrl,
          is_active: true,
        };
        return saveRow(
          "products",
          mode,
          record.targetId,
          row as Record<string, unknown>,
          row as Record<string, unknown>,
          "Product",
        );
      }

      if (context.dataset === "prices") {
        const data = record.data as NormalizedPrice;
        const productId = record.resolved.productId;
        const supermarketId = record.resolved.supermarketId;
        if (!productId || !supermarketId) {
          throw new Error("Missing product or supermarket reference.");
        }
        const row: Tables["product_prices"]["Insert"] = {
          product_id: productId,
          supermarket_id: supermarketId,
          branch_id: record.resolved.branchId ?? null,
          price: data.price,
          currency: data.currency,
          is_in_stock: data.isInStock,
          notes: data.notes,
          source_id: context.sourceId,
          source_reference: data.sourceReference,
          source_url: data.sourceUrl,
          price_verified_at: data.verifiedAt,
          verified_by: data.verifiedAt ? context.actorUserId : null,
          imported_at: context.now,
        };
        return saveRow(
          "product_prices",
          mode,
          record.targetId,
          row as Record<string, unknown>,
          row as Record<string, unknown>,
          "Price",
        );
      }

      if (context.dataset === "offers") {
        const data = record.data as NormalizedOffer;
        const productId = record.resolved.productId;
        const supermarketId = record.resolved.supermarketId;
        if (!productId || !supermarketId) {
          throw new Error("Missing product or supermarket reference.");
        }
        const row: Tables["offers"]["Insert"] = {
          product_id: productId,
          supermarket_id: supermarketId,
          branch_id: record.resolved.branchId ?? null,
          flyer_id: record.resolved.flyerId ?? null,
          title_en: data.titleEn,
          title_ar: data.titleAr,
          offer_price: data.offerPrice,
          regular_price: data.regularPrice,
          currency: data.currency,
          valid_from: data.validFrom,
          valid_to: data.validTo,
          is_active: data.isActive,
          source_id: context.sourceId,
          source_reference: data.sourceReference,
          source_url: data.sourceUrl,
          price_verified_at: data.verifiedAt,
          verified_by: data.verifiedAt ? context.actorUserId : null,
          imported_at: context.now,
        };
        return saveRow(
          "offers",
          mode,
          record.targetId,
          row as Record<string, unknown>,
          row as Record<string, unknown>,
          "Offer",
        );
      }

      const data = record.data as NormalizedFlyer;
      const supermarketId = record.resolved.supermarketId;
      if (!supermarketId) throw new Error("Missing supermarket reference.");
      const row: Tables["flyers"]["Insert"] = {
        supermarket_id: supermarketId,
        title_en: data.titleEn,
        title_ar: data.titleAr,
        description_en: data.descriptionEn,
        description_ar: data.descriptionAr,
        status: data.status,
        valid_from: data.validFrom,
        valid_to: data.validTo,
        cover_image_url: data.coverImageUrl,
        source_id: context.sourceId,
        source_reference: data.sourceReference,
        source_url: data.sourceUrl,
        imported_at: context.now,
      };
      const update: Tables["flyers"]["Update"] = { ...row };
      if (data.status === "published") {
        if (mode === "create") {
          row.published_at = context.now;
        } else if (!record.resolved.flyerPublishedAt) {
          update.published_at = context.now;
        }
      }
      return saveRow(
        "flyers",
        mode,
        record.targetId,
        row as Record<string, unknown>,
        update as Record<string, unknown>,
        "Flyer",
      );
    },
  };
}
