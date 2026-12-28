/**
 * Part 13 integration, security, and performance checks over HTTP.
 *
 * Requires a running server (no Supabase env, so auth-backed routes are in
 * their documented "not configured" state):
 *   BASE_URL=http://127.0.0.1:3105 node node_modules/jiti/lib/jiti-cli.mjs scripts/part13-http.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = (process.env.BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");

async function get(path: string, init?: RequestInit) {
  const started = performance.now();
  const res = await fetch(`${BASE}${path}`, { redirect: "manual", ...init });
  const body = await res.text();
  return { res, body, ms: performance.now() - started };
}

function assertSecurityHeaders(res: Response, path: string) {
  assert.equal(res.headers.get("x-content-type-options"), "nosniff", `${path} nosniff`);
  assert.equal(res.headers.get("x-frame-options"), "DENY", `${path} frame options`);
  assert.ok(res.headers.get("referrer-policy"), `${path} referrer policy`);
}

test("health: returns ok and does not leak secrets", async () => {
  const { res, body } = await get("/api/health");
  assert.equal(res.status, 200);
  const json = JSON.parse(body);
  assert.equal(json.status, "ok");
  assert.equal(json.service, "smartbasket-uae");
  assert.ok(["configured", "not_configured"].includes(json.supabase));
  assert.equal(/SERVICE_ROLE|anon_key|eyJ[A-Za-z0-9_-]{10,}/i.test(body), false);
});

test("public pages: English and Arabic home render with security headers", async () => {
  const en = await get("/en");
  assert.equal(en.res.status, 200);
  assertSecurityHeaders(en.res, "/en");
  assert.ok(/<html[^>]+lang="en"/i.test(en.body));
  assert.ok(/Find better grocery prices/i.test(en.body));

  const ar = await get("/ar");
  assert.equal(ar.res.status, 200);
  assert.ok(/<html[^>]+lang="ar"[^>]+dir="rtl"|<html[^>]+dir="rtl"[^>]+lang="ar"/i.test(ar.body));
});

test("search: demo catalog results, filters, and pagination", async () => {
  const base = await get("/en/search?q=milk");
  assert.equal(base.res.status, 200);
  assert.match(base.body, /milk/i);

  const filtered = await get("/en/search?q=milk&sort=lowest_price&offer=with&emirate=Dubai");
  assert.equal(filtered.res.status, 200);

  const none = await get("/en/search?q=zzzznotaproduct");
  assert.equal(none.res.status, 200);

  const page = await get("/en/search?page=2");
  assert.equal(page.res.status, 200);
});

test("security: search query with XSS and SQL injection is not reflected raw", async () => {
  const xss = await get("/en/search?q=" + encodeURIComponent('"><script>alert(1)</script>'));
  assert.equal(xss.res.status, 200);
  assert.equal(xss.body.includes("<script>alert(1)</script>"), false);
  assert.equal(xss.body.includes('"><script>alert'), false);

  const sqli = await get("/en/search?q=" + encodeURIComponent("' OR 1=1; drop table products; --"));
  assert.equal(sqli.res.status, 200);
  assert.equal(/syntax error|SQLSTATE|pg_/i.test(sqli.body), false);
});

test("SEO pages: offers, product, flyer, store, category, and emirate pages", async () => {
  const paths = [
    "/en/uae",
    "/en/uae/offers",
    "/en/uae/products/demo-full-cream-milk-1l",
    "/en/uae/supermarkets/demo-fresh-market",
    "/en/uae/flyers/demo-flyer-demo-fresh-market-weekly",
    "/en/uae/categories/dairy",
    "/en/uae/dubai",
    "/ar/uae/products/demo-full-cream-milk-1l",
  ];
  for (const path of paths) {
    const { res, body } = await get(path);
    assert.equal(res.status, 200, `${path} status`);
    assert.ok(/<h1/i.test(body), `${path} has an h1`);
    assert.ok(/rel="canonical"/i.test(body), `${path} canonical`);
  }
});

test("SEO pages: expired flyer is noindex and active flyer is indexable", async () => {
  const expired = await get("/en/uae/flyers/demo-flyer-demo-fresh-market-expired");
  assert.equal(expired.res.status, 200);
  assert.match(expired.body, /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i);

  const active = await get("/en/uae/flyers/demo-flyer-demo-fresh-market-weekly");
  assert.equal(active.res.status, 200);
  assert.equal(/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(active.body), false);
});

test("stores and cart pages render", async () => {
  const stores = await get("/en/stores");
  assert.equal(stores.res.status, 200);
  assert.match(stores.body, /demo-fresh-market|Demo Fresh Market/i);

  const branch = await get("/en/stores/30000000-0000-4000-8000-000000000001");
  assert.equal(branch.res.status, 200);

  const cart = await get("/en/cart");
  assert.equal(cart.res.status, 200);
});

test("public APIs: branches, optimize validation, and optimizer output", async () => {
  const branches = await get("/api/stores/branches?city=dubai");
  assert.equal(branches.res.status, 200);
  const branchJson = JSON.parse(branches.body);
  assert.equal(branchJson.ok, true);
  assert.ok(Array.isArray(branchJson.items));
  assert.ok(branchJson.items.every((b: { emirate?: string }) => !b.emirate || b.emirate.toLowerCase() === "dubai"));

  const invalid = await get("/api/optimize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not json",
  });
  assert.equal(invalid.res.status, 400);

  const badShape = await get("/api/optimize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: [{ productId: "x" }] }),
  });
  assert.equal(badShape.res.status, 400);

  const ok = await get("/api/optimize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [
        { productId: "demo-product-milk", nameEn: "Milk", nameAr: "حليب", quantity: 2 },
        { productId: "demo-product-eggs", nameEn: "Eggs", nameAr: "بيض", quantity: 1 },
      ],
      maxStores: 2,
    }),
  });
  assert.equal(ok.res.status, 200);
  const json = JSON.parse(ok.body);
  assert.ok(Array.isArray(json.options));
  assert.ok(json.options.length > 0);
});

test("admin APIs: not configured returns 503, cross-origin write returns 403", async () => {
  const imports = await get("/api/admin/imports");
  assert.equal(imports.res.status, 503);
  assert.equal(JSON.parse(imports.body).error, "auth_not_configured");

  const upload = await get("/api/admin/imports/preview", { method: "POST" });
  assert.equal(upload.res.status, 503);

  const crossOrigin = await get("/api/admin/products", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://evil.example",
      "Sec-Fetch-Site": "cross-site",
    },
    body: JSON.stringify({ nameEn: "x" }),
  });
  assert.equal(crossOrigin.res.status, 403);
  assert.equal(JSON.parse(crossOrigin.body).error, "same_origin_required");

  const retry = await get("/api/admin/imports/retry", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: BASE },
    body: JSON.stringify({ jobId: "00000000-0000-4000-8000-000000000001" }),
  });
  assert.equal(retry.res.status, 503);

  const login = await get("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" },
    body: JSON.stringify({ email: "a@b.c", password: "x" }),
  });
  assert.equal(login.res.status, 403);
});

test("register API: rejects invalid payload before auth config check", async () => {
  const bad = await get("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: BASE },
    body: JSON.stringify({ email: "not-an-email", password: "short" }),
  });
  assert.equal(bad.res.status, 400);
});

test("admin pages redirect to admin login when auth is not configured", async () => {
  for (const path of ["/en/admin", "/en/admin/imports", "/en/admin/users"]) {
    const { res } = await get(path);
    assert.ok([307, 302, 303].includes(res.status), `${path} redirects (got ${res.status})`);
    assert.match(res.headers.get("location") ?? "", /\/en\/admin\/login/, `${path} location`);
  }
  const login = await get("/en/admin/login");
  assert.equal(login.res.status, 200);
  assert.match(login.body, /Admin sign in/i);
});

test("404 handling: unknown routes and slugs return not-found UI", async () => {
  const missing = await get("/en/this-route-does-not-exist");
  assert.ok([404, 200].includes(missing.res.status));
  const missingProduct = await get("/en/uae/products/not-a-real-product-slug");
  assert.ok([404, 200].includes(missingProduct.res.status));
  assert.match(missingProduct.body, /not found|could not be found|404/i);
});

test("performance: key pages and APIs answer within local budgets", async () => {
  const samples: Array<[string, number]> = [];
  for (const path of ["/en", "/en/search?q=milk", "/en/uae/offers", "/api/stores/branches"]) {
    const { res, ms, body } = await get(path);
    assert.equal(res.status, 200, path);
    samples.push([path, ms]);
    assert.ok(ms < 4000, `${path} took ${ms.toFixed(0)} ms`);
    assert.ok(body.length < 500_000, `${path} HTML/JSON is ${body.length} bytes`);
  }
  const optimize = await get("/api/optimize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: Array.from({ length: 20 }, (_, i) => ({
        productId: i % 2 === 0 ? "demo-product-milk" : "demo-product-eggs",
        nameEn: "Demo",
        nameAr: "تجريبي",
        quantity: 1,
      })),
      maxStores: 3,
    }),
  });
  assert.equal(optimize.res.status, 200);
  assert.ok(optimize.ms < 1500, `optimize API took ${optimize.ms.toFixed(0)} ms`);
  console.log(
    "timings ms:",
    samples.map(([path, ms]) => `${path}=${ms.toFixed(0)}`).join(", "),
    `optimize=${optimize.ms.toFixed(0)}`,
  );
});
