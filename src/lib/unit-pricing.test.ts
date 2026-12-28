import { test } from "node:test";
import assert from "node:assert/strict";

import {
  formatQuantity,
  isProductUnit,
  normalizeUnitPrice,
  unitLabel,
} from "./product-units";
import { discountPercent, formatAed } from "./format";

test("unit prices normalize to kg, l, and item bases", () => {
  assert.deepEqual(normalizeUnitPrice(2.5, "g", 500), { amount: 5, basis: "kg" });
  assert.deepEqual(normalizeUnitPrice(2.5, "kg", 0.5), { amount: 5, basis: "kg" });
  assert.deepEqual(normalizeUnitPrice(12.95, "l", 1.8), { amount: 7.1944, basis: "l" });
  assert.deepEqual(normalizeUnitPrice(4, "ml", 750), { amount: 5.3333, basis: "l" });
  assert.deepEqual(normalizeUnitPrice(21.5, "piece", 30), { amount: 0.7167, basis: "item" });
  assert.deepEqual(normalizeUnitPrice(9, "pack", 3), { amount: 3, basis: "item" });
});

test("unit price rejects invalid numbers and quantities", () => {
  assert.equal(normalizeUnitPrice(0, "g", 0), null);
  assert.equal(normalizeUnitPrice(-1, "g", 500), null);
  assert.equal(normalizeUnitPrice(Number.NaN, "g", 500), null);
  assert.equal(normalizeUnitPrice(5, "kg", Number.POSITIVE_INFINITY), null);
  assert.equal(normalizeUnitPrice(5, "l", -1), null);
});

test("unit labels and quantities localize", () => {
  assert.equal(isProductUnit("kg"), true);
  assert.equal(isProductUnit("tonne"), false);
  assert.equal(unitLabel("kg", "en"), "kg");
  assert.equal(unitLabel("kg", "ar"), "كجم");
  assert.equal(unitLabel("unknown", "en"), "unknown");
  assert.ok(formatQuantity(1.5, "l", "en").includes("1.5"));
});

test("discount percent rounds and rejects invalid values", () => {
  assert.equal(discountPercent(5, 10), 50);
  assert.equal(discountPercent(7.25, 10), 28);
  assert.equal(discountPercent(10, 10), 0);
  assert.equal(discountPercent(11, 10), 0);
  assert.equal(discountPercent(5, 0), 0);
  assert.equal(discountPercent(Number.NaN, 10), 0);
  assert.equal(discountPercent(5, Number.POSITIVE_INFINITY), 0);
});

test("AED formatting uses two decimals for en and ar", () => {
  const en = formatAed(7.25, "en");
  assert.ok(en.includes("7.25"));
  assert.ok(en.includes("AED") || en.includes("د.إ") || /7\.25/.test(en));
  const ar = formatAed(7.25, "ar");
  assert.ok(ar.includes("7.25") || ar.includes("٧٫٢٥") || ar.includes("٧.٢٥"));
});
