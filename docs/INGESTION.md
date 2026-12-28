# Data ingestion (Part 12)

Authorized data only. The app never scrapes supermarket websites and never calls private APIs. Every import must have permission from the source owner. Every price, offer, and flyer needs a source, a source reference, a last-updated time, a verification time (may be empty), and an expiration for time-limited records.

## What exists

| Area | Files |
| --- | --- |
| Migration | `supabase/migrations/0015_data_ingestion.sql` |
| DB types | `src/types/database.ts` (new columns and `data_import_job_rows`) |
| Pipeline (pure) | `src/features/ingestion/lib/csv.ts`, `xlsx.ts`, `normalize.ts`, `validate.ts`, `pipeline.ts` |
| Executor | `src/features/ingestion/lib/executor.ts`, `memory.ts` (tests and sample run), `supabase-writer.ts`, `supabase-job-store.ts`, `snapshot.ts` |
| Request parser | `src/features/ingestion/lib/request.ts` (CSV, XLSX, pasted CSV, 1 MB limit, 1000 row limit) |
| Prepared connectors | `src/features/ingestion/lib/connectors.ts` (inactive without env vars) |
| Optional OCR | `src/features/ingestion/lib/ocr.ts` (inactive without env vars) |
| Admin API | `POST /api/admin/imports/preview`, `POST /api/admin/imports/execute`, `POST /api/admin/imports/retry` (all need `imports.manage` and same-origin) |
| Admin UI | `src/features/admin/components/imports-manager.tsx` on `/[locale]/admin/imports` |
| Samples | `public/samples/imports/products.csv`, `prices.csv`, `offers.csv`, `flyers.csv` |
| Local sample run | `npm run import:sample` (`scripts/run-sample-import.ts`) |

## Pipeline

1. Receive the payload (CSV/XLSX upload or pasted CSV).
2. Validate headers and rows. Errors block a row; warnings do not.
3. Normalize names (Arabic/Latin keys, slugs).
4. Normalize units and sizes (`500 g`, `1.5 L`, `30 pcs`, Arabic units). Large weights become kg and large volumes become L.
5. Detect duplicate rows in the file.
6. Match products by barcode, then slug, then name + brand + unit + quantity. Match stores by slug and branch slug.
7. Validate prices (AED only, 0 to 99,999.99, warning on 0 or above 1000).
8. Validate offer and flyer dates (UAE time for date-only values; end date becomes 23:59:59; expired records get a warning).
9. Attach provenance: source id/name, `source_reference`, `source_url`, `lastUpdatedAt`, `verifiedAt`, and `validTo` for offers/flyers.
10. Save rows with the admin's session client, so RLS checks `imports.manage`. Price changes are copied to `price_history` by the database trigger.
11. Search index: PostgreSQL expression indexes update automatically on save.
12. Record the job in `data_import_jobs`, per-row results in `data_import_job_rows`, and write an audit row.

## Dataset columns

Required columns:

| Dataset | Required | Product reference (prices/offers) |
| --- | --- | --- |
| products | `name_en`, `size` (or `unit` + `quantity`) | - |
| prices | `supermarket_slug`, `price`, `source_reference` | `product_barcode`, `product_slug`, or `product_name_en` |
| offers | `supermarket_slug`, `offer_price`, `valid_from`, `valid_to`, `source_reference` | same as prices |
| flyers | `supermarket_slug`, `title_en`, `valid_from`, `valid_to`, `source_reference` | - |

Optional columns include `name_ar`, `brand`, `category_slug`, `currency` (AED only), `in_stock`, `is_active`, `source_url`, `verified_at`, `notes`, `flyer_title_en`, `status` (draft/published/archived), `cover_image_url`.

Common header aliases such as `store`, `price_aed`, `start_date`, and `end_date` are accepted. For products, `barcode` and `product_barcode` both map to the product `barcode` column.

## Freshness and provenance

- `product_prices`, `offers`, and `flyers` store `source_id`, `source_reference`, `source_url`, and `imported_at`.
- `price_verified_at` stores the source's verification time. It is never invented.
- Offers and flyers store validity windows. The public site hides unpublished, paused, future, expired, and unverified expired records.
- The preview shows a freshness block for every price, offer, and flyer row.

## Prepared connectors and OCR (inactive by default)

| Connector | Env vars | Source type |
| --- | --- | --- |
| Authorized supermarket API | `INGESTION_API_URL`, `INGESTION_API_TOKEN` | `api` |
| Official supermarket feed | `INGESTION_FEED_URL`, `INGESTION_FEED_TOKEN` | `feed` |
| Authorized data partnership | `INGESTION_PARTNER_URL`, `INGESTION_PARTNER_TOKEN` | `partner` |
| Permitted D4D integration | `D4D_API_URL`, `D4D_API_KEY` | `d4d` |

None of these run automatically. Without the env vars each connector reports "not configured" and returns no data. Connector results still pass through the same validation pipeline.

OCR is optional: set `OCR_API_URL` and `OCR_API_KEY` (and optionally `OCR_PROVIDER`). Without them it reports "not configured" and does nothing.

## Local sample run

```
npm run import:sample
```

The script loads the four sample CSV files, runs flyers, products, prices, and offers through the real pipeline with the in-memory writer, then runs the set a second time. Pass 2 must be all unchanged. The sample data is fictional demo data, not live prices.

## Limits and risks

- File size limit is 1 MB. Row limit is 1000 per import.
- XLSX support reads the first worksheet only and imports it through `xlsx.ts` using Node's built-in `zlib` (no extra dependency).
- No live Supabase project is linked in this workspace. The preview/execute/retry routes and the admin upload UI were not run against a hosted database; they return 503 until Supabase env values are set.
- Stored retry jobs keep the parsed payload in `data_import_jobs.source_payload`. Do not store secrets or private contracts in a source payload.
- Retry re-runs the pipeline against current catalog data, so already-applied rows are skipped as unchanged.
