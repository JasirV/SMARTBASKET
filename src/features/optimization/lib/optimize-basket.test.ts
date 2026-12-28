import { test } from "node:test";
import assert from "node:assert/strict";

import { optimizeBasket } from "./optimize-basket";
import { buildDemoPriceOptions } from "./demo-price-options";
import type { BasketCartItem } from "../types";

const milk: BasketCartItem = {
  productId: "demo-product-milk",
  nameEn: "Full Cream Milk 1 L",
  nameAr: "حليب كامل الدسم ١ لتر",
  quantity: 1,
};

const eggs: BasketCartItem = {
  productId: "demo-product-eggs",
  nameEn: "Eggs 30 Pieces",
  nameAr: "بيض ٣٠ حبة",
  quantity: 1,
};

test("chooses the cheapest multi-store basket", () => {
  const options = buildDemoPriceOptions(["demo-product-milk", "demo-product-eggs"]);
  const result = optimizeBasket([milk, eggs], options, { maxStores: 3 });
  const recommended = result.options.find((option) => option.id === result.recommendedId);
  assert.ok(recommended);
  assert.equal(recommended.isComplete, true);
  assert.ok(recommended.totalCost < 29);
});

test("single-store option has all items when possible", () => {
  const options = buildDemoPriceOptions(["demo-product-milk"]);
  const result = optimizeBasket([milk], options, { maxStores: 1 });
  const single = result.options.find((option) => option.strategy === "single_store");
  assert.ok(single);
  assert.equal(single.storeCount, 1);
  assert.equal(single.isComplete, true);
});

test("respects maxStores", () => {
  const options = buildDemoPriceOptions(["demo-product-milk", "demo-product-eggs"]);
  const result = optimizeBasket([milk, eggs], options, { maxStores: 1 });
  const recommended = result.options.find((option) => option.id === result.recommendedId);
  assert.ok(recommended);
  assert.ok(recommended.storeCount <= 1);
});

test("reports missing products", () => {
  const options = buildDemoPriceOptions([]);
  const result = optimizeBasket([milk], options, { maxStores: 2 });
  const recommended = result.options.find((option) => option.id === result.recommendedId);
  assert.ok(recommended);
  assert.deepEqual(recommended.missingProductIds, ["demo-product-milk"]);
  assert.equal(recommended.isComplete, false);
});

test("empty basket returns no options", () => {
  const result = optimizeBasket([], {}, { maxStores: 2 });
  assert.equal(result.options.length, 0);
  assert.equal(result.recommendedId, null);
});

test("preferred stores restricts results", () => {
  const options = buildDemoPriceOptions(["demo-product-milk"]);
  const result = optimizeBasket([milk], options, {
    maxStores: 2,
    preferredSupermarketIds: ["demo-value-grocers"],
  });
  const preferred = result.options.find((option) => option.strategy === "preferred_stores");
  assert.ok(preferred);
  assert.ok(preferred.stores.every((store) => store.supermarketId === "demo-value-grocers"));
});

test("expired offers are removed", () => {
  const options = buildDemoPriceOptions(["demo-product-milk"]);
  for (const option of options["demo-product-milk"]) {
    if (option.isOffer) option.validTo = "2020-01-01T00:00:00.000Z";
  }
  const result = optimizeBasket([milk], options, { maxStores: 2, now: "2026-12-24T00:00:00.000Z" });
  const recommended = result.options.find((option) => option.id === result.recommendedId);
  assert.ok(recommended);
  assert.ok(recommended.items.every((line) => !line.chosen.isOffer));
});