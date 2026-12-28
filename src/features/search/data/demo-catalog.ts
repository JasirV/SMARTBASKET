import type { EmirateName } from "@/lib/emirates";
import type { ProductUnit } from "@/lib/product-units";

/**
 * Demo catalogue used only when Supabase is not configured.
 *
 * It mirrors the demonstration rows in supabase/seed.sql: fictional stores,
 * products, prices, and offers. None of these values are live prices.
 */

export interface DemoBranch {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  emirate: EmirateName;
}

export interface DemoStore {
  slug: string;
  nameEn: string;
  nameAr: string;
  displayOrder: number;
  branches: DemoBranch[];
}

export interface DemoCategory {
  slug: string;
  parentSlug: string | null;
  nameEn: string;
  nameAr: string;
  displayOrder: number;
}

export interface DemoPrice {
  supermarketSlug: string;
  branchId: string | null;
  price: number;
  updatedAt: string;
  verifiedAt: string | null;
}

export interface DemoOffer {
  supermarketSlug: string;
  branchId: string | null;
  offerPrice: number;
  regularPrice: number;
  updatedAt: string;
  verifiedAt: string | null;
}

export interface DemoProduct {
  id: string;
  slug: string;
  categorySlug: string;
  nameEn: string;
  nameAr: string;
  brand: string | null;
  barcode: string | null;
  unit: ProductUnit;
  quantity: number;
  updatedAt: string;
  prices: DemoPrice[];
  offers: DemoOffer[];
}

export const DEMO_DATA_SOURCE_SLUG = "demo-seed";

export const DEMO_STORES: DemoStore[] = [
  {
    slug: "demo-fresh-market",
    nameEn: "Demo Fresh Market",
    nameAr: "ديمو فريش ماركت (تجريبي)",
    displayOrder: 1,
    branches: [
      {
        id: "30000000-0000-4000-8000-000000000001",
        slug: "al-barsha-demo",
        nameEn: "Al Barsha (Demo)",
        nameAr: "البرشاء (تجريبي)",
        emirate: "Dubai",
      },
      {
        id: "30000000-0000-4000-8000-000000000002",
        slug: "al-nahda-demo",
        nameEn: "Al Nahda (Demo)",
        nameAr: "النهدة (تجريبي)",
        emirate: "Sharjah",
      },
    ],
  },
  {
    slug: "demo-value-grocers",
    nameEn: "Demo Value Grocers",
    nameAr: "ديمو فالي جروسرز (تجريبي)",
    displayOrder: 2,
    branches: [
      {
        id: "30000000-0000-4000-8000-000000000003",
        slug: "al-reem-demo",
        nameEn: "Al Reem Island (Demo)",
        nameAr: "جزيرة الريم (تجريبي)",
        emirate: "Abu Dhabi",
      },
      {
        id: "30000000-0000-4000-8000-000000000004",
        slug: "deira-demo",
        nameEn: "Deira (Demo)",
        nameAr: "ديرة (تجريبي)",
        emirate: "Dubai",
      },
    ],
  },
];

export const DEMO_CATEGORIES: DemoCategory[] = [
  {
    slug: "dairy",
    parentSlug: null,
    nameEn: "Dairy",
    nameAr: "الألبان",
    displayOrder: 1,
  },
  {
    slug: "bakery",
    parentSlug: null,
    nameEn: "Bakery",
    nameAr: "المخبوزات",
    displayOrder: 2,
  },
  {
    slug: "pantry",
    parentSlug: null,
    nameEn: "Pantry",
    nameAr: "البقالة الجافة",
    displayOrder: 3,
  },
  {
    slug: "beverages",
    parentSlug: null,
    nameEn: "Beverages",
    nameAr: "المشروبات",
    displayOrder: 4,
  },
  {
    slug: "produce",
    parentSlug: null,
    nameEn: "Produce",
    nameAr: "الخضروات والفواكه",
    displayOrder: 5,
  },
  {
    slug: "rice-pasta",
    parentSlug: "pantry",
    nameEn: "Rice and Pasta",
    nameAr: "الأرز والمعكرونة",
    displayOrder: 6,
  },
];

export const DEMO_PRODUCTS: DemoProduct[] = [
  {
    id: "demo-product-milk",
    slug: "demo-full-cream-milk-1l",
    categorySlug: "dairy",
    nameEn: "Full Cream Milk 1 L",
    nameAr: "حليب كامل الدسم ١ لتر",
    brand: "Demo Dairy",
    barcode: "6290000000011",
    unit: "l",
    quantity: 1,
    updatedAt: "2026-12-19T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: null,
        price: 7.5,
        updatedAt: "2026-12-18T08:00:00.000Z",
        verifiedAt: null,
      },
      {
        supermarketSlug: "demo-value-grocers",
        branchId: "30000000-0000-4000-8000-000000000004",
        price: 6.95,
        updatedAt: "2026-12-18T09:00:00.000Z",
        verifiedAt: null,
      },
      {
        supermarketSlug: "demo-fresh-market",
        branchId: "30000000-0000-4000-8000-000000000001",
        price: 7.95,
        updatedAt: "2026-12-18T10:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: null,
        offerPrice: 5.95,
        regularPrice: 7.5,
        updatedAt: "2026-12-21T08:00:00.000Z",
        verifiedAt: null,
      },
    ],
  },
  {
    id: "demo-product-labneh",
    slug: "demo-labneh-400g",
    categorySlug: "dairy",
    nameEn: "Labneh 400 g",
    nameAr: "لبنة ٤٠٠ غرام",
    brand: "Demo Dairy",
    barcode: "6290000000028",
    unit: "g",
    quantity: 400,
    updatedAt: "2026-12-12T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: null,
        price: 9.25,
        updatedAt: "2026-12-12T08:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [],
  },
  {
    id: "demo-product-greek-yogurt",
    slug: "demo-greek-yogurt-500g",
    categorySlug: "dairy",
    nameEn: "Greek Yogurt 500 g",
    nameAr: "روب يوناني ٥٠٠ غرام",
    brand: "Demo Dairy",
    barcode: "6290000000035",
    unit: "g",
    quantity: 500,
    updatedAt: "2026-12-20T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: null,
        price: 11.25,
        updatedAt: "2026-12-20T08:00:00.000Z",
        verifiedAt: null,
      },
      {
        supermarketSlug: "demo-value-grocers",
        branchId: "30000000-0000-4000-8000-000000000003",
        price: 10.5,
        updatedAt: "2026-12-20T09:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: null,
        offerPrice: 8.95,
        regularPrice: 11.25,
        updatedAt: "2026-12-20T10:00:00.000Z",
        verifiedAt: null,
      },
    ],
  },
  {
    id: "demo-product-brown-bread",
    slug: "demo-brown-bread-600g",
    categorySlug: "bakery",
    nameEn: "Brown Bread 600 g",
    nameAr: "خبز أسمر ٦٠٠ غرام",
    brand: "Demo Bakery",
    barcode: "6290000000042",
    unit: "g",
    quantity: 600,
    updatedAt: "2026-12-11T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: null,
        price: 5.0,
        updatedAt: "2026-12-11T08:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [],
  },
  {
    id: "demo-product-eggs",
    slug: "demo-eggs-30",
    categorySlug: "dairy",
    nameEn: "Eggs 30 Pieces",
    nameAr: "بيض ٣٠ حبة",
    brand: "Demo Farm",
    barcode: "6290000000059",
    unit: "piece",
    quantity: 30,
    updatedAt: "2026-12-10T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-value-grocers",
        branchId: null,
        price: 21.5,
        updatedAt: "2026-12-10T08:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [],
  },
  {
    id: "demo-product-basmati-rice",
    slug: "demo-basmati-rice-5kg",
    categorySlug: "rice-pasta",
    nameEn: "Basmati Rice 5 kg",
    nameAr: "أرز بسمتي ٥ كيلو",
    brand: "Demo Pantry",
    barcode: "6290000000066",
    unit: "kg",
    quantity: 5,
    updatedAt: "2026-12-14T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: "30000000-0000-4000-8000-000000000002",
        price: 54.0,
        updatedAt: "2026-12-14T08:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [],
  },
  {
    id: "demo-product-olive-oil",
    slug: "demo-olive-oil-750ml",
    categorySlug: "pantry",
    nameEn: "Extra Virgin Olive Oil 750 ml",
    nameAr: "زيت زيتون بكر ممتاز ٧٥٠ مل",
    brand: "Demo Pantry",
    barcode: "6290000000073",
    unit: "ml",
    quantity: 750,
    updatedAt: "2026-12-18T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-value-grocers",
        branchId: null,
        price: 32.75,
        updatedAt: "2026-12-18T08:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: "30000000-0000-4000-8000-000000000001",
        offerPrice: 24.95,
        regularPrice: 32.75,
        updatedAt: "2026-12-18T09:00:00.000Z",
        verifiedAt: null,
      },
    ],
  },
  {
    id: "demo-product-water",
    slug: "demo-drinking-water-1-5l",
    categorySlug: "beverages",
    nameEn: "Drinking Water 1.5 L",
    nameAr: "مياه شرب ١.٥ لتر",
    brand: "Demo Spring",
    barcode: "6290000000080",
    unit: "l",
    quantity: 1.5,
    updatedAt: "2026-12-09T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: null,
        price: 2.25,
        updatedAt: "2026-12-09T08:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [],
  },
  {
    id: "demo-product-tomatoes",
    slug: "demo-tomatoes-1kg",
    categorySlug: "produce",
    nameEn: "Tomatoes 1 kg",
    nameAr: "طماطم ١ كيلو",
    brand: null,
    barcode: "6290000000097",
    unit: "kg",
    quantity: 1,
    updatedAt: "2026-12-17T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-value-grocers",
        branchId: "30000000-0000-4000-8000-000000000003",
        price: 4.95,
        updatedAt: "2026-12-17T08:00:00.000Z",
        verifiedAt: null,
      },
      {
        supermarketSlug: "demo-fresh-market",
        branchId: null,
        price: 5.25,
        updatedAt: "2026-12-17T09:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [],
  },
  {
    id: "demo-product-onions-500g",
    slug: "demo-onions-500g",
    categorySlug: "produce",
    nameEn: "Onions 500 g",
    nameAr: "بصل ٥٠٠ غرام",
    brand: "Demo Farm",
    barcode: "6290000000103",
    unit: "g",
    quantity: 500,
    updatedAt: "2026-12-16T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: null,
        price: 2.75,
        updatedAt: "2026-12-16T08:00:00.000Z",
        verifiedAt: null,
      },
      {
        supermarketSlug: "demo-value-grocers",
        branchId: null,
        price: 2.5,
        updatedAt: "2026-12-16T09:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [
      {
        supermarketSlug: "demo-value-grocers",
        branchId: null,
        offerPrice: 2.5,
        regularPrice: 2.75,
        updatedAt: "2026-12-16T10:00:00.000Z",
        verifiedAt: null,
      },
    ],
  },
  {
    id: "demo-product-onions-1kg",
    slug: "demo-onions-1kg",
    categorySlug: "produce",
    nameEn: "Onions 1 kg",
    nameAr: "بصل ١ كيلو",
    brand: "Demo Farm",
    barcode: "6290000000110",
    unit: "kg",
    quantity: 1,
    updatedAt: "2026-12-21T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: null,
        price: 4.75,
        updatedAt: "2026-12-21T08:00:00.000Z",
        verifiedAt: null,
      },
      {
        supermarketSlug: "demo-value-grocers",
        branchId: "30000000-0000-4000-8000-000000000004",
        price: 4.5,
        updatedAt: "2026-12-21T09:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: "30000000-0000-4000-8000-000000000001",
        offerPrice: 3.75,
        regularPrice: 4.75,
        updatedAt: "2026-12-21T10:00:00.000Z",
        verifiedAt: null,
      },
    ],
  },
  {
    id: "demo-product-sunflower-oil",
    slug: "demo-sunflower-oil-1-8l",
    categorySlug: "pantry",
    nameEn: "Sunflower Oil 1.8 L",
    nameAr: "زيت دوار الشمس ١.٨ لتر",
    brand: "Demo Pantry",
    barcode: "6290000000127",
    unit: "l",
    quantity: 1.8,
    updatedAt: "2026-12-22T08:00:00.000Z",
    prices: [
      {
        supermarketSlug: "demo-fresh-market",
        branchId: null,
        price: 16.5,
        updatedAt: "2026-12-22T08:00:00.000Z",
        verifiedAt: null,
      },
      {
        supermarketSlug: "demo-value-grocers",
        branchId: null,
        price: 15.75,
        updatedAt: "2026-12-22T09:00:00.000Z",
        verifiedAt: null,
      },
    ],
    offers: [
      {
        supermarketSlug: "demo-value-grocers",
        branchId: null,
        offerPrice: 12.95,
        regularPrice: 15.75,
        updatedAt: "2026-12-22T10:00:00.000Z",
        verifiedAt: null,
      },
    ],
  },
];

export const DEMO_BRANCHES: DemoBranch[] = DEMO_STORES.flatMap(
  (store) => store.branches,
);
