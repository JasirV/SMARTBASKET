import { test } from "node:test";
import assert from "node:assert/strict";

import {
  decodeCart,
  encodeCart,
  groupCartByStore,
  selectCartCount,
  selectCartLines,
} from "../src/stores/cart-store";
import {
  getOfferState,
  isFlyerActive,
  isOfferActive,
  isOfferExpired,
} from "../src/features/seo/lib/catalog-query";
import { optimizeBasket } from "../src/features/optimization/lib/optimize-basket";
import type { CartItem } from "../src/types";
import type { PriceOption, BasketCartItem } from "../src/features/optimization/types";
import type { SeoCatalog, SeoFlyer, SeoOffer } from "../src/features/seo/types";

/* ---------------------------------- Cart ---------------------------------- */

const cartA: CartItem = {
  productId: "p1",
  nameEn: "Milk 1 L",
  nameAr: "حليب",
  quantity: 2,
  addedAt: "2026-12-28T00:00:00.000Z",
  supermarketName: "Demo Fresh Market",
  price: 7.25,
};
const cartB: CartItem = {
  productId: "p2",
  nameEn: "Bread 600 g",
  nameAr: "خبز",
  quantity: 3,
  addedAt: "2026-12-28T00:00:00.000Z",
  supermarketName: "Demo Value Grocers",
  price: 3.5,
};
const cartC: CartItem = {
  productId: "p3",
  nameEn: "Water 1.5 L",
  nameAr: "ماء",
  quantity: 1,
  addedAt: "2026-12-28T00:00:00.000Z",
  supermarketName: null,
  price: 1.5,
};

test("cart: quantity and line counts", () => {
  assert.equal(selectCartLines({ items: [] }), 0);
  assert.equal(selectCartCount({ items: [] }), 0);
  assert.equal(selectCartLines({ items: [cartA, cartB] }), 2);
  assert.equal(selectCartCount({ items: [cartA, cartB, cartC] }), 6);
});

test("cart: total quantity and estimated total use finite numbers", () => {
  const items = [cartA, cartB, cartC];
  const total = items.reduce((sum, item) => sum + (item.price ?? 0) * item.quantity, 0);
  assert.equal(total, 26.5);
  assert.ok(Number.isFinite(total));
});

test("cart: grouping by store, missing store name falls back", () => {
  const groups = groupCartByStore([cartA, cartB, cartC]);
  assert.equal(groups.size, 3);
  assert.deepEqual(groups.get("Demo Fresh Market")?.map((i) => i.productId), ["p1"]);
  assert.deepEqual(groups.get("Demo Value Grocers")?.map((i) => i.productId), ["p2"]);
  assert.deepEqual(groups.get("Unknown store")?.map((i) => i.productId), ["p3"]);
});

test("cart: share encoding round-trips and rejects tampered data", () => {
  const encoded = encodeCart([cartA, cartB]);
  assert.equal(typeof encoded, "string");
  assert.ok(encoded.length > 0);
  const decoded = decodeCart(encoded);
  assert.equal(decoded.length, 2);
  assert.equal(decoded[0].productId, "p1");
  assert.equal(decoded[1].quantity, 3);

  assert.deepEqual(decodeCart("not-base64!!"), []);
  assert.deepEqual(decodeCart(""), []);
  // Valid base64 of JSON that is not an array.
  assert.deepEqual(decodeCart(Buffer.from(JSON.stringify({ a: 1 })).toString("base64")), []);
  // Entries without a string productId are dropped.
  const mixed = Buffer.from(
    JSON.stringify([{ productId: "ok" }, { noId: true }, null, { productId: 5 }]),
  ).toString("base64");
  assert.deepEqual(decodeCart(mixed).map((i) => i.productId), ["ok"]);
});

/* ----------------------------- Offer validity ----------------------------- */

const now = new Date("2026-12-28T12:00:00.000Z");
const flyerBase: SeoFlyer = {
  id: "f1",
  storeSlug: "demo-fresh-market",
  titleEn: "Week",
  titleAr: "أسبوع",
  descriptionEn: null,
  descriptionAr: null,
  status: "published",
  validFrom: "2026-12-27T00:00:00.000Z",
  validTo: "2027-01-05T00:00:00.000Z",
  coverImageUrl: null,
  sourceUrl: null,
  updatedAt: "2026-12-27T00:00:00.000Z",
  pages: [],
};
const offerBase: SeoOffer = {
  id: "o1",
  storeSlug: "demo-fresh-market",
  branchId: null,
  productSlug: "milk",
  flyerId: null,
  titleEn: "Offer",
  titleAr: "عرض",
  offerPrice: 5,
  regularPrice: 7,
  discountPercent: 29,
  validFrom: "2026-12-27T00:00:00.000Z",
  validTo: "2027-01-05T00:00:00.000Z",
  isActive: true,
  updatedAt: "2026-12-27T00:00:00.000Z",
  verifiedAt: null,
  sourceUrl: null,
};

test("offer validity: active window, future, expired, and paused", () => {
  assert.equal(isOfferActive(offerBase, null, now), true);
  assert.equal(isOfferActive({ ...offerBase, validFrom: "2027-01-01T00:00:00.000Z" }, null, now), false);
  assert.equal(isOfferActive({ ...offerBase, validTo: "2026-12-01T00:00:00.000Z" }, null, now), false);
  assert.equal(isOfferActive({ ...offerBase, isActive: false }, null, now), false);
  assert.equal(isOfferActive({ ...offerBase, validFrom: "bad" }, null, now), false);
});

test("offer validity: flyer status and expiry gate linked offers", () => {
  assert.equal(isOfferActive({ ...offerBase, flyerId: "f1" }, flyerBase, now), true);
  assert.equal(isOfferActive({ ...offerBase, flyerId: "f1" }, { ...flyerBase, status: "draft" }, now), false);
  assert.equal(isOfferActive({ ...offerBase, flyerId: "f1" }, { ...flyerBase, validTo: "2026-12-01T00:00:00.000Z" }, now), false);
  assert.equal(isOfferActive({ ...offerBase, flyerId: "f1" }, null, now), false);
});

test("offer state: active, expired, and unavailable", () => {
  const catalog = {
    stores: [{ slug: "demo-fresh-market" }],
    branches: [],
    categories: [],
    products: [{ slug: "milk" }],
    prices: [],
    flyers: [flyerBase],
    offers: [offerBase],
  } as unknown as SeoCatalog;
  assert.equal(getOfferState(catalog, offerBase, now), "active");
  assert.equal(
    getOfferState(catalog, { ...offerBase, validTo: "2026-12-01T00:00:00.000Z" }, now),
    "expired",
  );
  assert.equal(isOfferExpired({ ...offerBase, validTo: "2026-12-01T00:00:00.000Z" }, null, now), true);
  assert.equal(isOfferExpired({ ...offerBase, isActive: false, validTo: "2026-12-01T00:00:00.000Z" }, null, now), false);
  assert.equal(getOfferState(catalog, { ...offerBase, isActive: false }, now), "unavailable");
});

test("flyer validity: published and inside window only", () => {
  assert.equal(isFlyerActive(flyerBase, now), true);
  assert.equal(isFlyerActive({ ...flyerBase, status: "draft" }, now), false);
  assert.equal(isFlyerActive({ ...flyerBase, status: "archived" }, now), false);
  assert.equal(isFlyerActive({ ...flyerBase, validFrom: "2027-01-01T00:00:00.000Z" }, now), false);
  assert.equal(isFlyerActive({ ...flyerBase, validTo: "2026-12-01T00:00:00.000Z" }, now), false);
});

/* ----------------------------- Basket optimization ------------------------ */

function option(partial: Partial<PriceOption> & Pick<PriceOption, "productId" | "supermarketId" | "price">): PriceOption {
  return {
    supermarketName: partial.supermarketId,
    branchId: null,
    branchName: null,
    branchEmirate: null,
    unitPrice: null,
    unitPriceBasis: null,
    isOffer: false,
    validFrom: null,
    validTo: null,
    available: true,
    priceVerifiedAt: null,
    lastUpdated: "2026-12-27T00:00:00.000Z",
    ...partial,
  };
}

const items: BasketCartItem[] = [
  { productId: "milk", nameEn: "Milk", nameAr: "حليب", quantity: 2 },
  { productId: "bread", nameEn: "Bread", nameAr: "خبز", quantity: 1 },
];

test("basket: picks the cheapest complete multi-store basket and exact totals", () => {
  const optionsByProduct: Record<string, PriceOption[]> = {
    milk: [
      option({ productId: "milk", supermarketId: "store-a", price: 5 }),
      option({ productId: "milk", supermarketId: "store-b", price: 4 }),
    ],
    bread: [
      option({ productId: "bread", supermarketId: "store-a", price: 3 }),
      option({ productId: "bread", supermarketId: "store-b", price: 2.5 }),
    ],
  };
  const result = optimizeBasket(items, optionsByProduct, { maxStores: 2, now: now.toISOString() });
  const recommended = result.options.find((o) => o.id === result.recommendedId);
  assert.ok(recommended);
  // store-b is cheapest for both: 2*4 + 2.5 = 10.5
  assert.equal(recommended.totalCost, 10.5);
  assert.equal(recommended.isComplete, true);
  assert.equal(recommended.storeCount, 1);
  assert.deepEqual(recommended.missingProductIds, []);
});

test("basket: travel cost can change the cheapest store", () => {
  const optionsByProduct: Record<string, PriceOption[]> = {
    milk: [
      option({ productId: "milk", supermarketId: "store-a", price: 5 }),
      option({ productId: "milk", supermarketId: "store-b", price: 4 }),
    ],
    bread: [
      option({ productId: "bread", supermarketId: "store-a", price: 3 }),
      option({ productId: "bread", supermarketId: "store-b", price: 2.5 }),
    ],
  };
  const result = optimizeBasket(items, optionsByProduct, {
    maxStores: 2,
    now: now.toISOString(),
    travelCostByStore: { "store-b": 5 },
  });
  const recommended = result.options.find((o) => o.id === result.recommendedId);
  assert.ok(recommended);
  // store-a: 2*5 + 3 = 13; store-b: 10.5 + 5 = 15.5
  assert.equal(recommended.totalCost, 13);
});

test("basket: unavailable, future, and expired offers are ignored", () => {
  const optionsByProduct: Record<string, PriceOption[]> = {
    milk: [
      option({ productId: "milk", supermarketId: "store-a", price: 1, isOffer: true, available: false }),
      option({ productId: "milk", supermarketId: "store-a", price: 2, isOffer: true, validFrom: "2027-01-01T00:00:00.000Z" }),
      option({ productId: "milk", supermarketId: "store-a", price: 3, isOffer: true, validTo: "2026-12-01T00:00:00.000Z" }),
      option({ productId: "milk", supermarketId: "store-a", price: 6 }),
    ],
    bread: [option({ productId: "bread", supermarketId: "store-a", price: 2 })],
  };
  const result = optimizeBasket(items, optionsByProduct, { maxStores: 1, now: now.toISOString() });
  const recommended = result.options.find((o) => o.id === result.recommendedId);
  assert.ok(recommended);
  assert.ok(recommended.items.every((line) => !line.chosen.isOffer));
  assert.equal(recommended.totalCost, 14);
});

test("basket: quantity scales line totals and missing products are reported", () => {
  const optionsByProduct: Record<string, PriceOption[]> = {
    milk: [option({ productId: "milk", supermarketId: "store-a", price: 4.25 })],
  };
  const result = optimizeBasket(items, optionsByProduct, { maxStores: 2, now: now.toISOString() });
  const recommended = result.options.find((o) => o.id === result.recommendedId) ??
    result.options.find((o) => o.strategy === "single_store") ??
    result.options[0];
  assert.ok(recommended);
  assert.equal(recommended.isComplete, false);
  assert.deepEqual(recommended.missingProductIds, ["bread"]);
  const milkLine = recommended.items.find((line) => line.productId === "milk");
  assert.ok(milkLine);
  assert.equal(milkLine.lineTotal, 8.5);
});

test("basket: empty basket and no price options are handled", () => {
  const empty = optimizeBasket([], {}, { maxStores: 2 });
  assert.equal(empty.options.length, 0);
  assert.equal(empty.recommendedId, null);

  const none = optimizeBasket(items, {}, { maxStores: 2 });
  assert.ok(none.options.length > 0);
  assert.ok(none.options.every((o) => o.isComplete === false));
});
