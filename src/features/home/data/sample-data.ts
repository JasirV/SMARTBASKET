import type { CityId } from "@/lib/emirates";

/**
 * Homepage sample data for design review.
 *
 * Every name, price, offer, flyer, and count here is fictional demo content.
 * None of it is a live supermarket price or offer. Do not connect these
 * values to real store data.
 */

export interface LocalizedText {
  en: string;
  ar: string;
}

export type CategoryKey =
  | "dairy"
  | "bakery"
  | "produce"
  | "pantry"
  | "beverages"
  | "meat"
  | "household"
  | "snacks";

export interface SampleOffer {
  id: string;
  product: LocalizedText;
  unit: LocalizedText;
  supermarket: LocalizedText;
  price: number;
  regularPrice: number;
  category: CategoryKey;
}

export interface SampleFlyer {
  id: string;
  title: LocalizedText;
  supermarket: LocalizedText;
  pages: number;
}

export interface SampleCategory {
  key: CategoryKey;
  items: number;
  query: LocalizedText;
}

export interface SampleCheapestProduct {
  id: string;
  product: LocalizedText;
  unit: LocalizedText;
  supermarket: LocalizedText;
  price: number;
  regularPrice: number;
  category: CategoryKey;
}

export interface SamplePriceEntry {
  supermarket: LocalizedText;
  price: number;
}

export interface SampleComparison {
  id: string;
  product: LocalizedText;
  unit: LocalizedText;
  category: CategoryKey;
  entries: SamplePriceEntry[];
}

export interface SampleSupermarket {
  id: string;
  name: LocalizedText;
  initials: string;
  branches: number;
  offers: number;
}

export interface SampleBasketLine {
  product: LocalizedText;
  price: number;
}

export function localized(text: LocalizedText, locale: string): string {
  return locale === "ar" ? text.ar : text.en;
}

export const SAMPLE_OFFERS: SampleOffer[] = [
  {
    id: "sample-offer-milk",
    product: { en: "Fresh Milk", ar: "حليب طازج" },
    unit: { en: "1 L", ar: "1 لتر" },
    supermarket: { en: "Green Valley Market", ar: "سوق الوادي الأخضر" },
    price: 6.5,
    regularPrice: 8,
    category: "dairy",
  },
  {
    id: "sample-offer-rice",
    product: { en: "Basmati Rice", ar: "أرز بسمتي" },
    unit: { en: "5 kg", ar: "5 كجم" },
    supermarket: { en: "FreshOasis", ar: "واحة الطازج" },
    price: 42,
    regularPrice: 54,
    category: "pantry",
  },
  {
    id: "sample-offer-olive-oil",
    product: { en: "Extra Virgin Olive Oil", ar: "زيت زيتون بكر ممتاز" },
    unit: { en: "500 ml", ar: "500 مل" },
    supermarket: { en: "Desert Basket", ar: "سلة الصحراء" },
    price: 28.5,
    regularPrice: 38,
    category: "pantry",
  },
  {
    id: "sample-offer-yogurt",
    product: { en: "Greek Yogurt", ar: "زبادي يوناني" },
    unit: { en: "500 g", ar: "500 جم" },
    supermarket: { en: "Gulf Harvest Co.", ar: "شركة حصاد الخليج" },
    price: 9.75,
    regularPrice: 13,
    category: "dairy",
  },
  {
    id: "sample-offer-tomatoes",
    product: { en: "Red Tomatoes", ar: "طماطم حمراء" },
    unit: { en: "1 kg", ar: "1 كجم" },
    supermarket: { en: "Green Valley Market", ar: "سوق الوادي الأخضر" },
    price: 4.5,
    regularPrice: 6.5,
    category: "produce",
  },
  {
    id: "sample-offer-orange-juice",
    product: { en: "Orange Juice", ar: "عصير برتقال" },
    unit: { en: "1 L", ar: "1 لتر" },
    supermarket: { en: "Al Waha Foods", ar: "أغذية الواحة" },
    price: 8.25,
    regularPrice: 11,
    category: "beverages",
  },
];

export const SAMPLE_FLYERS: SampleFlyer[] = [
  {
    id: "sample-flyer-green-valley",
    title: { en: "Fresh Week Picks", ar: "مختارات الأسبوع الطازجة" },
    supermarket: { en: "Green Valley Market", ar: "سوق الوادي الأخضر" },
    pages: 8,
  },
  {
    id: "sample-flyer-freshoasis",
    title: { en: "Pantry Stock-Up", ar: "شحن مخزن المؤونة" },
    supermarket: { en: "FreshOasis", ar: "واحة الطازج" },
    pages: 12,
  },
  {
    id: "sample-flyer-desert-basket",
    title: { en: "Everyday Value", ar: "قيمة يومية" },
    supermarket: { en: "Desert Basket", ar: "سلة الصحراء" },
    pages: 6,
  },
  {
    id: "sample-flyer-gulf-harvest",
    title: { en: "Morning Favourites", ar: "المفضلة الصباحية" },
    supermarket: { en: "Gulf Harvest Co.", ar: "شركة حصاد الخليج" },
    pages: 10,
  },
];

export const SAMPLE_CATEGORIES: SampleCategory[] = [
  { key: "dairy", items: 24, query: { en: "dairy", ar: "ألبان" } },
  { key: "bakery", items: 18, query: { en: "bakery", ar: "مخبوزات" } },
  { key: "produce", items: 32, query: { en: "vegetables", ar: "خضروات" } },
  { key: "pantry", items: 41, query: { en: "pantry", ar: "مؤونة" } },
  { key: "beverages", items: 27, query: { en: "juice", ar: "عصير" } },
  { key: "meat", items: 15, query: { en: "chicken", ar: "دجاج" } },
  { key: "household", items: 22, query: { en: "household", ar: "منزلية" } },
  { key: "snacks", items: 19, query: { en: "snacks", ar: "وجبات خفيفة" } },
];

export const SAMPLE_CHEAPEST_PRODUCTS: SampleCheapestProduct[] = [
  {
    id: "sample-cheapest-milk",
    product: { en: "Fresh Milk", ar: "حليب طازج" },
    unit: { en: "1 L", ar: "1 لتر" },
    supermarket: { en: "Green Valley Market", ar: "سوق الوادي الأخضر" },
    price: 6.5,
    regularPrice: 8,
    category: "dairy",
  },
  {
    id: "sample-cheapest-eggs",
    product: { en: "Farm Eggs", ar: "بيض المزرعة" },
    unit: { en: "30 pieces", ar: "30 حبة" },
    supermarket: { en: "FreshOasis", ar: "واحة الطازج" },
    price: 17.5,
    regularPrice: 21,
    category: "dairy",
  },
  {
    id: "sample-cheapest-bread",
    product: { en: "Whole Wheat Bread", ar: "خبز قمح كامل" },
    unit: { en: "600 g", ar: "600 جم" },
    supermarket: { en: "Desert Basket", ar: "سلة الصحراء" },
    price: 5.25,
    regularPrice: 6.5,
    category: "bakery",
  },
  {
    id: "sample-cheapest-water",
    product: { en: "Mineral Water", ar: "مياه معدنية" },
    unit: { en: "6 x 1.5 L", ar: "6 × 1.5 لتر" },
    supermarket: { en: "Al Waha Foods", ar: "أغذية الواحة" },
    price: 7.5,
    regularPrice: 9,
    category: "beverages",
  },
];

export const SAMPLE_COMPARISONS: SampleComparison[] = [
  {
    id: "sample-compare-milk",
    product: { en: "Fresh Milk", ar: "حليب طازج" },
    unit: { en: "1 L", ar: "1 لتر" },
    category: "dairy",
    entries: [
      { supermarket: { en: "Green Valley Market", ar: "سوق الوادي الأخضر" }, price: 6.5 },
      { supermarket: { en: "FreshOasis", ar: "واحة الطازج" }, price: 6.95 },
      { supermarket: { en: "Desert Basket", ar: "سلة الصحراء" }, price: 7.5 },
    ],
  },
  {
    id: "sample-compare-rice",
    product: { en: "Basmati Rice", ar: "أرز بسمتي" },
    unit: { en: "5 kg", ar: "5 كجم" },
    category: "pantry",
    entries: [
      { supermarket: { en: "FreshOasis", ar: "واحة الطازج" }, price: 42 },
      { supermarket: { en: "Green Valley Market", ar: "سوق الوادي الأخضر" }, price: 44.5 },
      { supermarket: { en: "Gulf Harvest Co.", ar: "شركة حصاد الخليج" }, price: 47 },
    ],
  },
  {
    id: "sample-compare-oil",
    product: { en: "Extra Virgin Olive Oil", ar: "زيت زيتون بكر ممتاز" },
    unit: { en: "500 ml", ar: "500 مل" },
    category: "pantry",
    entries: [
      { supermarket: { en: "Desert Basket", ar: "سلة الصحراء" }, price: 28.5 },
      { supermarket: { en: "Al Waha Foods", ar: "أغذية الواحة" }, price: 31 },
      { supermarket: { en: "FreshOasis", ar: "واحة الطازج" }, price: 33.75 },
    ],
  },
];

export const SAMPLE_SUPERMARKETS: SampleSupermarket[] = [
  {
    id: "sample-supermarket-green-valley",
    name: { en: "Green Valley Market", ar: "سوق الوادي الأخضر" },
    initials: "GV",
    branches: 12,
    offers: 18,
  },
  {
    id: "sample-supermarket-freshoasis",
    name: { en: "FreshOasis", ar: "واحة الطازج" },
    initials: "FO",
    branches: 9,
    offers: 14,
  },
  {
    id: "sample-supermarket-desert-basket",
    name: { en: "Desert Basket", ar: "سلة الصحراء" },
    initials: "DB",
    branches: 7,
    offers: 11,
  },
  {
    id: "sample-supermarket-gulf-harvest",
    name: { en: "Gulf Harvest Co.", ar: "شركة حصاد الخليج" },
    initials: "GH",
    branches: 6,
    offers: 9,
  },
];

export const SAMPLE_CITY_STORES: Record<CityId, number> = {
  dubai: 48,
  abuDhabi: 32,
  sharjah: 24,
  ajman: 9,
  ummAlQuwain: 4,
  rasAlKhaimah: 7,
  fujairah: 5,
};

export const SAMPLE_BASKET: SampleBasketLine[] = [
  { product: { en: "Fresh Milk 1 L", ar: "حليب طازج 1 لتر" }, price: 6.5 },
  { product: { en: "Basmati Rice 5 kg", ar: "أرز بسمتي 5 كجم" }, price: 42 },
  { product: { en: "Farm Eggs 30 pcs", ar: "بيض المزرعة 30 حبة" }, price: 17.5 },
];

export const SAMPLE_BASKET_TOTAL = SAMPLE_BASKET.reduce(
  (sum, line) => sum + line.price,
  0,
);
