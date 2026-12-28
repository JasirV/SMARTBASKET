import { DEMO_BRANCHES as INDOOR_DEMO_BRANCHES } from "../../indoor/data/demo-indoor";
import {
  DEMO_CATEGORIES,
  DEMO_PRODUCTS,
  DEMO_STORES,
} from "../../search/data/demo-catalog";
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

/**
 * Demo catalog for the SEO pages when Supabase is not configured.
 *
 * It reuses the demonstration products and stores (fictional sample data, not
 * live prices). Offer and flyer validity dates are relative to the current
 * time so the demo always has active, expired, paused, and future records to
 * show how the SEO rules treat each one.
 */

const DAY_MS = 86_400_000;

function addDays(base: Date, days: number): string {
  return new Date(base.getTime() + days * DAY_MS).toISOString();
}

function roundDiscount(offerPrice: number, regularPrice: number | null): number | null {
  if (
    regularPrice === null ||
    !Number.isFinite(regularPrice) ||
    regularPrice <= 0 ||
    regularPrice <= offerPrice
  ) {
    return null;
  }
  return Math.round(((regularPrice - offerPrice) / regularPrice) * 100 * 100) / 100;
}

export const DEMO_SEO_FLYER_IDS = {
  freshWeekly: "demo-flyer-demo-fresh-market-weekly",
  valueWeekly: "demo-flyer-demo-value-grocers-weekly",
  freshExpired: "demo-flyer-demo-fresh-market-expired",
} as const;

export function buildDemoSeoCatalog(now: Date = new Date()): SeoCatalog {
  const storeNames = new Map(DEMO_STORES.map((store) => [store.slug, store]));
  const branchSlugById = new Map(INDOOR_DEMO_BRANCHES.map((branch) => [branch.id, branch.slug]));

  const stores: SeoStore[] = DEMO_STORES.map((store) => ({
    id: `demo-store-${store.slug}`,
    slug: store.slug,
    nameEn: store.nameEn,
    nameAr: store.nameAr,
    descriptionEn: "Sample supermarket for design review. Not a real chain.",
    descriptionAr: "سوبرماركت تجريبي لمراجعة التصميم. ليس سلسلة حقيقية.",
    websiteUrl: null,
    logoUrl: null,
    displayOrder: store.displayOrder,
  }));

  const branches: SeoBranch[] = INDOOR_DEMO_BRANCHES.map((branch) => ({
    id: branch.id,
    storeSlug: branch.storeSlug,
    slug: branch.slug,
    nameEn: branch.nameEn,
    nameAr: branch.nameAr,
    emirate: branch.emirate as SeoBranch["emirate"],
    area: branch.area,
    addressLine: branch.addressLine,
    latitude: branch.latitude,
    longitude: branch.longitude,
    phone: branch.phone,
    openingHours: branch.openingHours,
    hasIndoorMap: branch.hasIndoorMap,
  }));

  const categories: SeoCategory[] = DEMO_CATEGORIES.map((category) => ({
    slug: category.slug,
    parentSlug: category.parentSlug,
    nameEn: category.nameEn,
    nameAr: category.nameAr,
    displayOrder: category.displayOrder,
  }));

  const products: SeoProduct[] = DEMO_PRODUCTS.map((product) => ({
    id: product.id,
    slug: product.slug,
    categorySlug: product.categorySlug,
    nameEn: product.nameEn,
    nameAr: product.nameAr,
    brand: product.brand,
    barcode: product.barcode,
    unit: product.unit,
    quantity: product.quantity,
    imageUrl: null,
    descriptionEn: null,
    descriptionAr: null,
    updatedAt: product.updatedAt,
  }));

  const prices: SeoPriceRow[] = [];
  for (const product of DEMO_PRODUCTS) {
    product.prices.forEach((price, index) => {
      if (price.branchId && !branchSlugById.has(price.branchId)) return;
      prices.push({
        id: `demo-price-${product.slug}-${price.supermarketSlug}-${price.branchId ?? "all"}-${index}`,
        productSlug: product.slug,
        storeSlug: price.supermarketSlug,
        branchId: price.branchId,
        price: price.price,
        updatedAt: price.updatedAt,
        verifiedAt: price.verifiedAt,
        sourceUrl: null,
      });
    });
  }

  const activeFrom = addDays(now, -3);
  const activeTo = addDays(now, 7);
  const expiredFrom = addDays(now, -14);
  const expiredTo = addDays(now, -4);
  const futureFrom = addDays(now, 2);
  const futureTo = addDays(now, 9);

  const offers: SeoOffer[] = [];
  for (const product of DEMO_PRODUCTS) {
    for (const offer of product.offers) {
      const branchSlug = offer.branchId
        ? branchSlugById.get(offer.branchId)
        : null;
      if (offer.branchId && !branchSlug) continue;

      const store = storeNames.get(offer.supermarketSlug);
      if (!store) continue;

      const flyerId =
        offer.branchId === null
          ? offer.supermarketSlug === "demo-fresh-market"
            ? DEMO_SEO_FLYER_IDS.freshWeekly
            : offer.supermarketSlug === "demo-value-grocers"
              ? DEMO_SEO_FLYER_IDS.valueWeekly
              : null
          : null;

      offers.push({
        id: `demo-offer-${product.slug}-${offer.supermarketSlug}-${branchSlug ?? "all"}`,
        productSlug: product.slug,
        storeSlug: offer.supermarketSlug,
        branchId: offer.branchId,
        flyerId,
        titleEn: `${product.nameEn} offer (Demo)`,
        titleAr: `${product.nameAr} (عرض تجريبي)`,
        offerPrice: offer.offerPrice,
        regularPrice: offer.regularPrice,
        discountPercent: roundDiscount(offer.offerPrice, offer.regularPrice),
        validFrom: activeFrom,
        validTo: activeTo,
        isActive: true,
        updatedAt: offer.updatedAt,
        verifiedAt: offer.verifiedAt,
        sourceUrl: null,
      });
    }
  }

  // Extra demo records that exercise the SEO content rules.
  offers.push({
    id: "demo-offer-full-cream-milk-expired",
    productSlug: "demo-full-cream-milk-1l",
    storeSlug: "demo-fresh-market",
    branchId: null,
    flyerId: DEMO_SEO_FLYER_IDS.freshExpired,
    titleEn: "Milk weekend saver (Demo, expired)",
    titleAr: "عرض عطلة نهاية الأسبوع للحليب (تجريبي، منتهي)",
    offerPrice: 6.25,
    regularPrice: 7.5,
    discountPercent: roundDiscount(6.25, 7.5),
    validFrom: expiredFrom,
    validTo: expiredTo,
    isActive: true,
    updatedAt: expiredFrom,
    verifiedAt: null,
    sourceUrl: null,
  });
  offers.push({
    id: "demo-offer-brown-bread-paused",
    productSlug: "demo-brown-bread-600g",
    storeSlug: "demo-fresh-market",
    branchId: null,
    flyerId: null,
    titleEn: "Bread offer paused (Demo)",
    titleAr: "عرض الخبز متوقف مؤقتاً (تجريبي)",
    offerPrice: 4.25,
    regularPrice: 5,
    discountPercent: roundDiscount(4.25, 5),
    validFrom: activeFrom,
    validTo: activeTo,
    isActive: false,
    updatedAt: activeFrom,
    verifiedAt: null,
    sourceUrl: null,
  });
  offers.push({
    id: "demo-offer-drinking-water-future",
    productSlug: "demo-drinking-water-1-5l",
    storeSlug: "demo-fresh-market",
    branchId: null,
    flyerId: null,
    titleEn: "Water offer coming soon (Demo)",
    titleAr: "عرض المياه قريباً (تجريبي)",
    offerPrice: 1.75,
    regularPrice: 2.25,
    discountPercent: roundDiscount(1.75, 2.25),
    validFrom: futureFrom,
    validTo: futureTo,
    isActive: true,
    updatedAt: activeFrom,
    verifiedAt: null,
    sourceUrl: null,
  });

  const flyers: SeoFlyer[] = [
    {
      id: DEMO_SEO_FLYER_IDS.freshWeekly,
      storeSlug: "demo-fresh-market",
      titleEn: "Demo Fresh Market - Weekly Saver (Demo)",
      titleAr: "ديمو فريش ماركت - عروض الأسبوع (تجريبي)",
      descriptionEn: "Sample flyer for development. Not a real promotion.",
      descriptionAr: "نشرة تجريبية للتطوير فقط. ليست عرضاً حقيقياً.",
      status: "published",
      validFrom: activeFrom,
      validTo: activeTo,
      coverImageUrl: null,
      sourceUrl: null,
      updatedAt: activeFrom,
      pages: [
        { pageNumber: 1, imageUrl: null, widthPx: 1200, heightPx: 1700 },
        { pageNumber: 2, imageUrl: null, widthPx: 1200, heightPx: 1700 },
      ],
    },
    {
      id: DEMO_SEO_FLYER_IDS.valueWeekly,
      storeSlug: "demo-value-grocers",
      titleEn: "Demo Value Grocers - Pantry Picks (Demo)",
      titleAr: "ديمو فالي جروسرز - مختارات المؤونة (تجريبي)",
      descriptionEn: "Sample flyer for development. Not a real promotion.",
      descriptionAr: "نشرة تجريبية للتطوير فقط. ليست عرضاً حقيقياً.",
      status: "published",
      validFrom: addDays(now, -2),
      validTo: addDays(now, 6),
      coverImageUrl: null,
      sourceUrl: null,
      updatedAt: addDays(now, -2),
      pages: [{ pageNumber: 1, imageUrl: null, widthPx: 1200, heightPx: 1700 }],
    },
    {
      id: DEMO_SEO_FLYER_IDS.freshExpired,
      storeSlug: "demo-fresh-market",
      titleEn: "Demo Fresh Market - Last Week (Demo, expired)",
      titleAr: "ديمو فريش ماركت - الأسبوع الماضي (تجريبي، منتهي)",
      descriptionEn: "Expired sample flyer for development. Not a real promotion.",
      descriptionAr: "نشرة تجريبية منتهية للتطوير فقط. ليست عرضاً حقيقياً.",
      status: "published",
      validFrom: addDays(now, -20),
      validTo: addDays(now, -8),
      coverImageUrl: null,
      sourceUrl: null,
      updatedAt: addDays(now, -20),
      pages: [{ pageNumber: 1, imageUrl: null, widthPx: 1200, heightPx: 1700 }],
    },
  ];

  return { stores, branches, categories, products, prices, offers, flyers };
}
