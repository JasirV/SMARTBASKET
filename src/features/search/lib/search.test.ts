import { test } from "node:test";
import assert from "node:assert/strict";

import {
  buildSearchHref,
  clearFiltersQuery,
  countActiveFilters,
  parseSearchQuery,
} from "./params";
import { DEMO_PRODUCTS, DEMO_STORES } from "../data/demo-catalog";

test("search params: defaults and validation", () => {
  const q = parseSearchQuery({});
  assert.equal(q.q, "");
  assert.equal(q.emirate, null);
  assert.equal(q.supermarket, null);
  assert.equal(q.category, null);
  assert.equal(q.brand, null);
  assert.equal(q.unit, null);
  assert.equal(q.minPrice, null);
  assert.equal(q.maxPrice, null);
  assert.equal(q.offer, "any");
  assert.equal(q.sort, "relevance");
  assert.equal(q.page, 1);

  const bad = parseSearchQuery({
    q: "x".repeat(500),
    emirate: "Mars",
    supermarket: "NOT A SLUG",
    category: "Dairy; drop",
    unit: "tonne",
    min: "-5",
    max: "abc",
    offer: "free",
    sort: "random",
    page: "-3",
  });
  assert.equal(bad.q.length, 100);
  assert.equal(bad.emirate, null);
  assert.equal(bad.supermarket, null);
  assert.equal(bad.category, null);
  assert.equal(bad.unit, null);
  assert.equal(bad.minPrice, null);
  assert.equal(bad.maxPrice, null);
  assert.equal(bad.offer, "any");
  assert.equal(bad.sort, "relevance");
  assert.equal(bad.page, 1);
});

test("search params: valid filters, price swap, and page cap", () => {
  const q = parseSearchQuery({
    q: "  milk  ",
    emirate: "Dubai",
    supermarket: "demo-fresh-market",
    category: "dairy",
    brand: "Demo Dairy",
    unit: "l",
    min: "10",
    max: "5",
    offer: "with",
    sort: "lowest_price",
    page: "9999",
  });
  assert.equal(q.q, "milk");
  assert.equal(q.emirate, "Dubai");
  assert.equal(q.supermarket, "demo-fresh-market");
  assert.equal(q.category, "dairy");
  assert.equal(q.brand, "Demo Dairy");
  assert.equal(q.unit, "l");
  assert.equal(q.minPrice, 5);
  assert.equal(q.maxPrice, 10);
  assert.equal(q.offer, "with");
  assert.equal(q.sort, "lowest_price");
  assert.equal(q.page, 500);
});

test("search params: href building, active filters, and clearing", () => {
  const q = parseSearchQuery({ q: "milk", emirate: "Dubai", offer: "with", page: "2" });
  assert.equal(countActiveFilters(q), 2);
  const href = buildSearchHref(q, { sort: "lowest_price" });
  assert.ok(href.startsWith("/search?"));
  assert.ok(href.includes("q=milk"));
  assert.ok(href.includes("offer=with"));
  assert.ok(href.includes("page=2"));
  assert.ok(href.includes("sort=lowest_price"));
  const cleared = clearFiltersQuery(q);
  assert.equal(cleared.emirate, null);
  assert.equal(cleared.offer, "any");
  assert.equal(cleared.page, 1);
  assert.equal(cleared.q, "milk");
  assert.equal(cleared.sort, "relevance");
});

test("demo catalog: stores, products, units, and prices are consistent", () => {
  const storeSlugs = new Set(DEMO_STORES.map((s) => s.slug));
  assert.ok(DEMO_STORES.length > 0);
  assert.ok(DEMO_PRODUCTS.length > 0);
  for (const product of DEMO_PRODUCTS) {
    assert.ok(product.quantity > 0, `${product.slug} quantity`);
    assert.ok(product.nameEn && product.nameAr, `${product.slug} names`);
    for (const price of product.prices) {
      assert.ok(storeSlugs.has(price.supermarketSlug), `${product.slug} store ${price.supermarketSlug}`);
      assert.ok(price.price > 0, `${product.slug} price`);
    }
    for (const offer of product.offers) {
      assert.ok(storeSlugs.has(offer.supermarketSlug));
      assert.ok(offer.offerPrice >= 0);
      assert.ok(offer.regularPrice >= offer.offerPrice, `${product.slug} regular >= offer`);
    }
  }
});
