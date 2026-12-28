import type { ExistingCatalog } from "../types";

/**
 * Minimal copy of the demo seed catalog (see supabase/seed.sql) for local
 * sample imports, tests, and the CLI sample run. These are fictional demo
 * records, not live prices.
 */
export function createSampleExistingCatalog(): ExistingCatalog {
  const category = (slug: string) => `seed-category-${slug}`;
  const product = (
    id: string,
    categorySlug: string,
    slug: string,
    nameEn: string,
    nameAr: string,
    brand: string | null,
    barcode: string,
    unit: string,
    quantity: number,
  ) => ({
    id: `seed-product-${id}`,
    slug,
    nameEn,
    nameAr,
    brand,
    barcode,
    unit,
    quantity,
    categoryId: category(categorySlug),
  });

  return {
    supermarkets: [
      { id: "seed-store-fresh", slug: "demo-fresh-market", nameEn: "Demo Fresh Market" },
      { id: "seed-store-value", slug: "demo-value-grocers", nameEn: "Demo Value Grocers" },
    ],
    branches: [
      { id: "seed-branch-barsha", supermarketId: "seed-store-fresh", slug: "al-barsha-demo" },
      { id: "seed-branch-nahda", supermarketId: "seed-store-fresh", slug: "al-nahda-demo" },
      { id: "seed-branch-reem", supermarketId: "seed-store-value", slug: "al-reem-demo" },
    ],
    categories: [
      { id: category("dairy"), slug: "dairy" },
      { id: category("bakery"), slug: "bakery" },
      { id: category("pantry"), slug: "pantry" },
      { id: category("beverages"), slug: "beverages" },
      { id: category("produce"), slug: "produce" },
      { id: category("rice-pasta"), slug: "rice-pasta" },
    ],
    products: [
      product("1", "dairy", "demo-full-cream-milk-1l", "Full Cream Milk 1 L", "حليب كامل الدسم ١ لتر", "Demo Dairy", "6290000000011", "l", 1),
      product("2", "dairy", "demo-labneh-400g", "Labneh 400 g", "لبنة ٤٠٠ غرام", "Demo Dairy", "6290000000028", "g", 400),
      product("3", "dairy", "demo-greek-yogurt-500g", "Greek Yogurt 500 g", "روب يوناني ٥٠٠ غرام", "Demo Dairy", "6290000000035", "g", 500),
      product("4", "bakery", "demo-brown-bread-600g", "Brown Bread 600 g", "خبز أسمر ٦٠٠ غرام", "Demo Bakery", "6290000000042", "g", 600),
      product("5", "dairy", "demo-eggs-30", "Eggs 30 Pieces", "بيض ٣٠ حبة", "Demo Farm", "6290000000059", "piece", 30),
      product("6", "rice-pasta", "demo-basmati-rice-5kg", "Basmati Rice 5 kg", "أرز بسمتي ٥ كيلو", "Demo Pantry", "6290000000066", "kg", 5),
      product("7", "pantry", "demo-olive-oil-750ml", "Extra Virgin Olive Oil 750 ml", "زيت زيتون بكر ممتاز ٧٥٠ مل", "Demo Pantry", "6290000000073", "ml", 750),
      product("8", "beverages", "demo-drinking-water-1-5l", "Drinking Water 1.5 L", "مياه شرب ١.٥ لتر", "Demo Spring", "6290000000080", "l", 1.5),
      product("9", "produce", "demo-tomatoes-1kg", "Tomatoes 1 kg", "طماطم ١ كيلو", null, "6290000000097", "kg", 1),
      product("10", "produce", "demo-onions-500g", "Onions 500 g", "بصل ٥٠٠ غرام", "Demo Farm", "6290000000103", "g", 500),
      product("11", "produce", "demo-onions-1kg", "Onions 1 kg", "بصل ١ كيلو", "Demo Farm", "6290000000110", "kg", 1),
      product("12", "pantry", "demo-sunflower-oil-1-8l", "Sunflower Oil 1.8 L", "زيت دوار الشمس ١.٨ لتر", "Demo Pantry", "6290000000127", "l", 1.8),
    ],
    flyers: [],
    prices: [],
    offers: [],
  };
}
