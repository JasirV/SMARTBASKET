import { test } from "node:test";
import assert from "node:assert/strict";

import { canonicalHeader, parseCsv, tabularToPayload } from "./csv";
import {
  normalizeDigits,
  normalizeNameKey,
  normalizeQuantityUnit,
  parseBoolean,
  parseDateValue,
  parsePrice,
  parseSize,
  slugify,
} from "./normalize";
import { validateHeaders, validatePriceRow, validateProductRow } from "./validate";
import { runImportPipeline } from "./pipeline";
import { executeImport, hasImportableRows } from "./executor";
import { createMemoryIngestion } from "./memory";
import { createSampleExistingCatalog } from "../data/sample-existing";
import { getConnectorStatuses, fetchConnectorRows } from "./connectors";
import { getOcrStatus, extractTextFromFlyer } from "./ocr";
import { parseImportRequest } from "./request";
import { readStoredPayload } from "./supabase-job-store";
import type { ExistingCatalog, ImportPayload } from "../types";

const NOW = new Date("2026-12-28T09:00:00.000Z");

function payload(dataset: ImportPayload["dataset"], csv: string): ImportPayload {
  return tabularToPayload(parseCsv(csv), dataset);
}

/* ------------------------------- CSV parsing ------------------------------ */

test("csv: quoted commas, escaped quotes, BOM, and CRLF", () => {
  const text = '\uFEFFname,note\r\n"Milk, 1 L","say ""hi"""\r\nBread,plain';
  const tabular = parseCsv(text);
  assert.deepEqual(tabular.headers, ["name", "note"]);
  assert.equal(tabular.rows.length, 2);
  assert.equal(tabular.rows[0].cells[0], "Milk, 1 L");
  assert.equal(tabular.rows[0].cells[1], 'say "hi"');
  assert.deepEqual(tabular.rows[1].cells, ["Bread", "plain"]);
});

test("csv: semicolon delimiter and header aliases", () => {
  const tabular = parseCsv("store;price_aed;barcode\nDemo;5.50;6290000000011");
  const p = tabularToPayload(tabular, "prices");
  assert.deepEqual(p.headers, ["supermarket_slug", "price", "product_barcode"]);
  assert.equal(p.rows[0].values.supermarket_slug, "Demo");
  assert.equal(p.rows[0].values.price, "5.50");
});

test("csv: products keep the barcode column", () => {
  assert.equal(canonicalHeader("barcode", "products"), "barcode");
  assert.equal(canonicalHeader("barcode", "prices"), "product_barcode");
  const p = payload("products", "barcode,name_en,name_ar,size\n6290000000011,Milk,حليب,1 L");
  assert.equal(p.headers[0], "barcode");
  assert.equal(p.rows[0].values.barcode, "6290000000011");
});

/* ------------------------------- Normalization ---------------------------- */

test("normalize: Arabic digits, prices, units, and sizes", () => {
  assert.equal(normalizeDigits("١٢٣٫٤٥"), "123.45");
  assert.equal(parsePrice("AED 7.25"), 7.25);
  assert.equal(parsePrice("٧٫٢٥"), 7.25);
  assert.equal(parsePrice("-1"), -1);
  assert.equal(parsePrice("abc"), null);
  assert.deepEqual(parseSize("500 g"), { unit: "g", quantity: 500 });
  assert.deepEqual(parseSize("1.5 L"), { unit: "l", quantity: 1.5 });
  assert.deepEqual(parseSize("30 pcs"), { unit: "piece", quantity: 30 });
  assert.deepEqual(parseSize("١ كيلو"), { unit: "kg", quantity: 1 });
  assert.deepEqual(normalizeQuantityUnit("1500", "g"), { unit: "kg", quantity: 1.5 });
  assert.deepEqual(normalizeQuantityUnit("1500", "ml"), { unit: "l", quantity: 1.5 });
  assert.equal(normalizeQuantityUnit("0", "g"), null);
  assert.equal(parseSize("500"), null);
});

test("normalize: name keys, slugs, booleans, dates", () => {
  assert.equal(normalizeNameKey("  Full   Cream Milk "), "full cream milk");
  assert.equal(normalizeNameKey("حليب كامل"), normalizeNameKey("حَلِيبْ  كامل"));
  assert.equal(slugify("Full Cream Milk 1 L!"), "full-cream-milk-1-l");
  assert.equal(parseBoolean("In Stock"), true);
  assert.equal(parseBoolean("no"), false);
  assert.equal(parseBoolean("maybe"), null);
  assert.equal(parseDateValue("2026-12-28", "from"), "2026-12-27T20:00:00.000Z");
  assert.equal(parseDateValue("2026-12-28", "to"), "2026-12-28T19:59:59.000Z");
  assert.equal(parseDateValue("28/12/2026", "from"), "2026-12-27T20:00:00.000Z");
  assert.equal(parseDateValue("not a date", "from"), null);
});

/* --------------------------------- Validation ----------------------------- */

test("validate: required headers per dataset", () => {
  assert.equal(validateHeaders("products", ["name_en", "size"]).length, 0);
  assert.ok(validateHeaders("products", ["name_en"]).some((i) => i.code === "missing_column"));
  assert.ok(validateHeaders("prices", ["supermarket_slug", "price"]).some((i) => i.code === "missing_column"));
  assert.equal(validateHeaders("prices", ["supermarket_slug", "price", "source_reference", "product_barcode"]).length, 0);
  assert.ok(validateHeaders("offers", ["supermarket_slug", "source_reference"]).length >= 3);
  assert.ok(validateHeaders("flyers", ["supermarket_slug"]).some((i) => i.code === "missing_column"));
});

test("validate: product row errors and warnings", () => {
  const ok = validateProductRow(
    { name_en: "Milk", name_ar: "حليب", barcode: "6290000000011", size: "1 L", category_slug: "dairy" },
    2,
  );
  assert.equal(ok.data?.unit, "l");
  assert.equal(ok.issues.length, 0);

  const badBarcode = validateProductRow({ name_en: "Milk", name_ar: "x", barcode: "12", size: "1 L" }, 3);
  assert.equal(badBarcode.data, null);
  assert.ok(badBarcode.issues.some((i) => i.code === "invalid_barcode"));

  const missingAr = validateProductRow({ name_en: "Milk", size: "1 L" }, 4);
  assert.equal(missingAr.data?.nameAr, "Milk");
  assert.ok(missingAr.issues.some((i) => i.code === "name_ar_missing" && i.severity === "warning"));

  const badSize = validateProductRow({ name_en: "Milk", name_ar: "حليب", size: "big" }, 5);
  assert.equal(badSize.data, null);
});

test("validate: price row needs source reference and rejects bad prices", () => {
  const base = {
    supermarket_slug: "demo-fresh-market",
    product_barcode: "6290000000011",
    price: "7.25",
    in_stock: "true",
    source_reference: "TAG-1",
  };
  const ok = validatePriceRow(base, 2, NOW);
  assert.equal(ok.data?.price, 7.25);
  assert.equal(ok.data?.currency, "AED");

  const missingRef = validatePriceRow({ ...base, source_reference: "" }, 3, NOW);
  assert.equal(missingRef.data, null);
  assert.ok(missingRef.issues.some((i) => i.code === "required_field"));

  const badUrl = validatePriceRow({ ...base, source_url: "javascript:alert(1)" }, 4, NOW);
  assert.equal(badUrl.data, null);
  assert.ok(badUrl.issues.some((i) => i.code === "invalid_url"));

  const wrongCurrency = validatePriceRow({ ...base, currency: "USD" }, 5, NOW);
  assert.equal(wrongCurrency.data, null);
  assert.ok(wrongCurrency.issues.some((i) => i.code === "currency_not_supported"));

  const zero = validatePriceRow({ ...base, price: "0" }, 6, NOW);
  assert.ok(zero.data);
  assert.ok(zero.issues.some((i) => i.code === "price_zero" && i.severity === "warning"));

  const negative = validatePriceRow({ ...base, price: "-3" }, 7, NOW);
  assert.equal(negative.data, null);
});

/* ---------------------------------- Pipeline ------------------------------ */

test("pipeline: product create, update, unchanged, and duplicates", () => {
  const existing = createSampleExistingCatalog();
  const csv = [
    "barcode,slug,name_en,name_ar,brand,category_slug,size,description_en",
    "6290000000134,demo-whole-wheat-bread-400g,Whole Wheat Bread 400 g,خبز قمح, Demo Bakery ,bakery,400 g,Bread",
    "6290000000134,,Whole Wheat Bread 400 g,خبز قمح,Demo Bakery,bakery,400 g,Bread",
    "6290000000011,demo-full-cream-milk-1l,Full Cream Milk 1 L,حليب كامل الدسم ١ لتر,Demo Dairy,dairy,1 L,New description",
    "6290000000028,demo-labneh-400g,Labneh 400 g,لبنة ٤٠٠ غرام,Demo Dairy,dairy,400 g,",
    "6290000000999,,Bad Category Product,منتج,Test,no-such-category,1 kg,",
  ].join("\n");
  const preview = runImportPipeline({ payload: payload("products", csv), existing, source: { id: "src", name: "Test" }, now: NOW });
  assert.equal(preview.fatalErrors.length, 0);
  assert.equal(preview.summary.total, 5);
  assert.equal(preview.summary.create, 1);
  assert.equal(preview.summary.update, 1);
  assert.equal(preview.summary.unchanged, 1);
  assert.equal(preview.summary.skipped, 1);
  assert.equal(preview.summary.failed, 1);
  assert.equal(preview.records[0].action, "create");
  assert.ok(preview.records[1].issues.some((i) => i.code === "duplicate_in_file"));
  assert.ok(preview.records[4].issues.some((i) => i.code === "unknown_category"));
});

test("pipeline: price rows match, flag duplicates, and attach provenance", () => {
  const existing = createSampleExistingCatalog();
  const csv = [
    "supermarket_slug,branch_slug,product_barcode,price,in_stock,source_reference,verified_at",
    "demo-fresh-market,al-barsha-demo,6290000000011,7.25,true,TAG-1,2026-12-27",
    "demo-fresh-market,al-barsha-demo,6290000000011,9.99,true,TAG-2,2026-12-27",
    "demo-fresh-market,no-such-branch,6290000000028,5.00,true,TAG-3,2026-12-27",
    "demo-fresh-market,al-barsha-demo,9999999999999,5.00,true,TAG-4,2026-12-27",
  ].join("\n");
  const preview = runImportPipeline({ payload: payload("prices", csv), existing, source: { id: "src", name: "Test" }, now: NOW });
  assert.equal(preview.records[0].action, "create");
  const freshness = preview.records[0].freshness;
  assert.ok(freshness);
  assert.equal(freshness.sourceReference, "TAG-1");
  assert.equal(freshness.sourceId, "src");
  assert.equal(freshness.lastUpdatedAt, NOW.toISOString());
  assert.ok(freshness.verifiedAt);
  assert.ok(preview.records[1].issues.some((i) => i.code === "duplicate_in_file"));
  assert.ok(preview.records[2].issues.some((i) => i.code === "unknown_branch"));
  assert.ok(preview.records[3].issues.some((i) => i.code === "product_not_found"));
});

test("pipeline: offers link flyers and warn on unpublished or expired flyers", () => {
  const existing: ExistingCatalog = {
    ...createSampleExistingCatalog(),
    flyers: [
      {
        id: "flyer-draft",
        supermarketId: "seed-store-fresh",
        titleEn: "Draft Flyer",
        titleAr: "نشرة",
        status: "draft",
        validFrom: "2026-12-28T00:00:00.000Z",
        validTo: "2027-01-10T23:59:59.000Z",
        sourceId: "src",
      },
    ],
  };
  const csv = [
    "supermarket_slug,product_slug,flyer_title_en,offer_price,regular_price,valid_from,valid_to,source_reference",
    "demo-fresh-market,demo-full-cream-milk-1l,Draft Flyer,5.00,7.25,2026-12-28,2027-01-10,TAG-OFFER-1",
    "demo-fresh-market,demo-full-cream-milk-1l,Missing Flyer,4.50,7.25,2026-12-28,2027-01-10,TAG-OFFER-2",
    "demo-fresh-market,demo-full-cream-milk-1l,,5.50,7.25,2026-12-28,2027-01-10,TAG-OFFER-3",
  ].join("\n");
  const preview = runImportPipeline({ payload: payload("offers", csv), existing, source: { id: "src", name: "Test" }, now: NOW });
  assert.equal(preview.records[0].resolved.flyerId, "flyer-draft");
  assert.ok(preview.records[0].issues.some((i) => i.code === "flyer_not_published" && i.severity === "warning"));
  assert.ok(preview.records[1].issues.some((i) => i.code === "flyer_not_found" && i.severity === "warning"));
  assert.equal(preview.records[2].resolved.flyerId, null);
  assert.equal(preview.records[2].freshness?.validTo !== null, true);
});

test("pipeline: flyer rows validate status and dates; fatal header errors stop the run", () => {
  const existing = createSampleExistingCatalog();
  const csv = [
    "supermarket_slug,title_en,title_ar,status,valid_from,valid_to,source_reference",
    "demo-fresh-market,Week Deals,عروض,published,2026-12-28,2027-01-10,FLY-1",
    "demo-fresh-market,Bad Status,عروض,online,2026-12-28,2027-01-10,FLY-2",
    "demo-fresh-market,Bad Dates,عروض,draft,2027-01-10,2026-12-28,FLY-3",
  ].join("\n");
  const preview = runImportPipeline({ payload: payload("flyers", csv), existing, source: { id: "src", name: "Test" }, now: NOW });
  assert.equal(preview.records[0].action, "create");
  assert.ok(preview.records[1].issues.some((i) => i.code === "invalid_status"));
  assert.ok(preview.records[2].issues.some((i) => i.code === "invalid_date_range"));

  const noHeader = runImportPipeline({ payload: payload("prices", "foo,bar\n1,2"), existing, now: NOW });
  assert.ok(noHeader.fatalErrors.length > 0);
  assert.equal(noHeader.records.length, 0);
});

test("executor: memory writer saves rows, records job/rows, and re-import is unchanged", async () => {
  const memory = createMemoryIngestion(createSampleExistingCatalog());
  const p = payload("products", "barcode,slug,name_en,name_ar,brand,category_slug,size\n6290000000134,demo-whole-wheat-bread-400g,Whole Wheat Bread 400 g,خبز قمح,Demo Bakery,bakery,400 g\n");
  const preview = runImportPipeline({ payload: p, existing: memory.catalog(), source: { id: "src", name: "Test" }, now: NOW });
  assert.equal(hasImportableRows(preview), true);

  const result = await executeImport({
    preview,
    payload: p,
    writer: memory.writer,
    jobStore: memory.jobStore,
    actorUserId: "user-1",
    sourceId: "src",
    sourceName: "Test",
    fileName: "products.csv",
    fileFormat: "csv",
    now: NOW,
  });
  assert.equal(result.status, "succeeded");
  assert.equal(result.summary.created, 1);
  assert.equal(result.rows[0].status, "created");
  assert.ok(result.rows[0].targetId);
  assert.equal(memory.jobs.length, 1);
  assert.equal(memory.jobs[0].status, "succeeded");
  assert.equal(memory.jobRows.get(result.jobId)?.length, 1);
  assert.equal(memory.catalog().products.some((x) => x.barcode === "6290000000134"), true);

  const again = runImportPipeline({ payload: p, existing: memory.catalog(), source: { id: "src", name: "Test" }, now: NOW });
  assert.equal(again.summary.unchanged, 1);
  assert.equal(hasImportableRows(again), false);
});

test("executor: a failing write counts as failed and keeps the job summary", async () => {
  const memory = createMemoryIngestion(createSampleExistingCatalog());
  const p = payload("prices", "supermarket_slug,branch_slug,product_barcode,price,source_reference\ndemo-fresh-market,al-barsha-demo,6290000000011,7.25,TAG-1\n");
  const preview = runImportPipeline({ payload: p, existing: memory.catalog(), now: NOW });
  const result = await executeImport({
    preview,
    payload: p,
    writer: { apply: async () => { throw new Error("db down"); } },
    jobStore: memory.jobStore,
    actorUserId: null,
    sourceId: "src",
    sourceName: "Test",
    fileName: null,
    fileFormat: null,
    now: NOW,
  });
  assert.equal(result.summary.failed, 1);
  assert.equal(result.rows[0].status, "failed");
  assert.ok(result.rows[0].issues.some((i) => i.code === "write_failed"));
});

/* ------------------------------ Connectors / OCR -------------------------- */

test("connectors: inactive until credentials exist, and parse authorized JSON rows", async () => {
  const statuses = getConnectorStatuses({});
  assert.equal(statuses.length, 4);
  assert.ok(statuses.every((s) => s.configured === false));

  const missing = await fetchConnectorRows("authorized_api", {});
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.equal(missing.code, "connector_not_configured");
    assert.deepEqual(missing.missingEnvVars, ["INGESTION_API_URL", "INGESTION_API_TOKEN"]);
  }

  const fakeFetch = (async () =>
    new Response(JSON.stringify({ rows: [{ Barcode: "6290000000011", price_aed: 7.25 }] }), { status: 200 })) as typeof fetch;
  const ok = await fetchConnectorRows(
    "authorized_api",
    { INGESTION_API_URL: "https://partner.example/feed", INGESTION_API_TOKEN: "test-token" },
    fakeFetch,
  );
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.deepEqual(ok.headers, ["product_barcode", "price"]);
    assert.equal(ok.rows[0].rowNumber, 2);
    assert.equal(ok.rows[0].values.price, "7.25");
  }

  const bad = (async () => new Response("not json", { status: 200 })) as typeof fetch;
  const invalid = await fetchConnectorRows(
    "official_feed",
    { INGESTION_FEED_URL: "https://partner.example/feed", INGESTION_FEED_TOKEN: "t" },
    bad,
  );
  assert.equal(invalid.ok, false);
  if (!invalid.ok) assert.equal(invalid.code, "connector_invalid_response");
});

test("ocr: disabled without config, sends image to configured provider", async () => {
  assert.equal(getOcrStatus({}).configured, false);
  const notConfigured = await extractTextFromFlyer({ imageUrl: "https://example.com/a.jpg" }, { env: {} });
  assert.equal(notConfigured.ok, false);
  if (!notConfigured.ok) assert.equal(notConfigured.code, "not_configured");

  const fakeFetch = (async () => new Response(JSON.stringify({ text: "Milk 7.25" }), { status: 200 })) as typeof fetch;
  const ok = await extractTextFromFlyer(
    { imageUrl: "https://example.com/a.jpg" },
    { env: { OCR_API_URL: "https://ocr.example/api", OCR_API_KEY: "k" }, fetchImpl: fakeFetch },
  );
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.text, "Milk 7.25");

  const badInput = await extractTextFromFlyer(
    { imageUrl: "javascript:alert(1)" },
    { env: { OCR_API_URL: "https://ocr.example/api", OCR_API_KEY: "k" }, fetchImpl: fakeFetch },
  );
  assert.equal(badInput.ok, false);
  if (!badInput.ok) assert.equal(badInput.code, "invalid_input");
});

/* ------------------------------ Request parsing --------------------------- */

test("request: JSON CSV text, invalid dataset, invalid source, and multipart upload", async () => {
  const sourceId = "00000000-0000-4000-8000-000000000001";
  const okReq = new Request("http://localhost/api/admin/imports/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataset: "prices", sourceId, text: "supermarket_slug,price,source_reference\ndemo,1,T" }),
  });
  const ok = await parseImportRequest(okReq);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.input.dataset, "prices");
    assert.equal(ok.input.fileFormat, "manual_csv");
    assert.equal(ok.input.payload.rows.length, 1);
  }

  const badDataset = await parseImportRequest(
    new Request("http://localhost/x", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataset: "users", sourceId, text: "a\nb" }),
    }),
  );
  assert.equal(badDataset.ok, false);
  if (!badDataset.ok) assert.equal(badDataset.error, "invalid_dataset");

  const badSource = await parseImportRequest(
    new Request("http://localhost/x", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataset: "prices", sourceId: "1; drop table", text: "a\nb" }),
    }),
  );
  assert.equal(badSource.ok, false);
  if (!badSource.ok) assert.equal(badSource.error, "invalid_source");

  const form = new FormData();
  form.set("dataset", "flyers");
  form.set("sourceId", sourceId);
  form.set("file", new File(["supermarket_slug,title_en,valid_from,valid_to,source_reference\ndemo,X,2026-12-28,2027-01-01,F1"], "flyers.csv", { type: "text/csv" }));
  const multipart = await parseImportRequest(new Request("http://localhost/x", { method: "POST", body: form }));
  assert.equal(multipart.ok, true);
  if (multipart.ok) {
    assert.equal(multipart.input.fileFormat, "csv");
    assert.equal(multipart.input.fileName, "flyers.csv");
  }

  const badType = new FormData();
  badType.set("dataset", "flyers");
  badType.set("sourceId", sourceId);
  badType.set("file", new File(["x"], "old.xls", { type: "application/vnd.ms-excel" }));
  const legacy = await parseImportRequest(new Request("http://localhost/x", { method: "POST", body: badType }));
  assert.equal(legacy.ok, false);
  if (!legacy.ok) assert.equal(legacy.error, "unsupported_file_type");
});

test("job store: readStoredPayload rejects malformed payloads", () => {
  assert.equal(readStoredPayload(null), null);
  assert.equal(readStoredPayload({ dataset: "users", headers: [], rows: [] }), null);
  const p = payload("products", "barcode,name_en,size\n6290000000011,Milk,1 L");
  const roundTrip = readStoredPayload(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(roundTrip, p);
});
