import { test } from "node:test";
import assert from "node:assert/strict";

import {
  checkRateLimit,
  clientAddress,
  resetRateLimit,
} from "../src/lib/auth/rate-limit";
import { fetchAllPages } from "../src/lib/supabase/paginate";
import {
  clampQuantity,
  decodeCart,
  encodeCart,
  MAX_CART_QUANTITY,
} from "../src/stores/cart-store";
import { pageWindow } from "../src/features/search/lib/params";

/* ------------------------------ Rate limit -------------------------------- */

test("rate limit: allows up to the limit, blocks after, and resets", () => {
  resetRateLimit();
  const now = 1_000_000;
  const options = { limit: 2, windowMs: 1000, now };

  assert.equal(checkRateLimit("ip-a", options).allowed, true);
  assert.equal(checkRateLimit("ip-a", options).allowed, true);
  const blocked = checkRateLimit("ip-a", options);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);

  // Another key is independent.
  assert.equal(checkRateLimit("ip-b", options).allowed, true);

  // After the window the counter starts again.
  const later = { ...options, now: now + 1001 };
  assert.equal(checkRateLimit("ip-a", later).allowed, true);
  resetRateLimit();
});

test("rate limit: client address reads proxy headers", () => {
  const withForwarded = new Request("http://localhost/", {
    headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
  });
  assert.equal(clientAddress(withForwarded), "203.0.113.7");

  const withRealIp = new Request("http://localhost/", {
    headers: { "x-real-ip": "198.51.100.2" },
  });
  assert.equal(clientAddress(withRealIp), "198.51.100.2");

  const none = new Request("http://localhost/");
  assert.equal(clientAddress(none), "unknown");
});

/* ------------------------------- Pagination ------------------------------- */

test("pagination: collects every page and stops on a short page", async () => {
  const total = 2500;
  const calls: Array<[number, number]> = [];
  const result = await fetchAllPages(async (from, to) => {
    calls.push([from, to]);
    const end = Math.min(to, total - 1);
    const data = [];
    for (let i = from; i <= end; i += 1) data.push(i);
    return { data, error: null };
  });

  assert.equal(result.error, null);
  assert.equal(result.rows.length, total);
  assert.equal(result.rows[0], 0);
  assert.equal(result.rows[total - 1], total - 1);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[0], [0, 999]);
});

test("pagination: returns the error and partial rows on failure", async () => {
  let call = 0;
  const result = await fetchAllPages(async (from, to) => {
    call += 1;
    if (call === 2) return { data: null, error: { message: "boom" } };
    return { data: new Array(to - from + 1).fill(1), error: null };
  });
  assert.equal(result.error, "boom");
  assert.equal(result.rows.length, 1000);
});

/* ---------------------------------- Cart ---------------------------------- */

test("cart: quantities are clamped to whole numbers within 1..999", () => {
  assert.equal(clampQuantity(0), 1);
  assert.equal(clampQuantity(-5), 1);
  assert.equal(clampQuantity(2.9), 2);
  assert.equal(clampQuantity(5000), MAX_CART_QUANTITY);
  assert.equal(clampQuantity(Number.NaN), 1);
});

test("cart: shared link sanitises bad fields and clamps quantities", () => {
  const raw = [
    {
      productId: "  p1  ",
      nameEn: "<script>alert(1)</script>Milk",
      nameAr: 5,
      quantity: 999999,
      price: -10,
      unit: "l",
      supermarketName: "Demo",
    },
    { productId: "p2", quantity: -3, price: 4.5, productQuantity: 0 },
    { productId: "", nameEn: "empty id" },
  ];
  const decoded = decodeCart(Buffer.from(JSON.stringify(raw)).toString("base64"));
  assert.equal(decoded.length, 2);
  assert.equal(decoded[0].productId, "p1");
  assert.equal(decoded[0].nameEn, "<script>alert(1)</script>Milk");
  assert.equal(typeof decoded[0].nameEn, "string");
  assert.equal(decoded[0].nameAr, "");
  assert.equal(decoded[0].quantity, MAX_CART_QUANTITY);
  assert.equal(decoded[0].price, null);
  assert.equal(decoded[1].quantity, 1);
  assert.equal(decoded[1].price, 4.5);
  assert.equal(decoded[1].productQuantity, null);
});

test("cart: encoded shared cart still round-trips", () => {
  const items = [
    {
      productId: "p1",
      nameEn: "Milk 1 L",
      nameAr: "حليب",
      quantity: 2,
      addedAt: "2026-12-28T00:00:00.000Z",
      supermarketName: "Demo Fresh Market",
      price: 7.25,
    },
  ];
  const decoded = decodeCart(encodeCart(items));
  assert.equal(decoded.length, 1);
  assert.equal(decoded[0].productId, "p1");
  assert.equal(decoded[0].quantity, 2);
  assert.equal(decoded[0].price, 7.25);
});

/* ------------------------------- Page window ------------------------------ */

test("page window: keeps first, last, and nearby pages with ellipsis", () => {
  assert.deepEqual(pageWindow(1, 1), [1]);
  assert.deepEqual(pageWindow(1, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(pageWindow(1, 20), [1, 2, 3, "ellipsis", 20]);
  assert.deepEqual(pageWindow(10, 20), [
    1,
    "ellipsis",
    8,
    9,
    10,
    11,
    12,
    "ellipsis",
    20,
  ]);
  assert.deepEqual(pageWindow(20, 20), [1, "ellipsis", 18, 19, 20]);
  assert.deepEqual(pageWindow(50, 20), [1, "ellipsis", 18, 19, 20]);
});
