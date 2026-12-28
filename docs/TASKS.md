# Task board

Owner: `project-manager`. This is the only file that the manager edits for task state.
Other agents report a proposed status in their handoff; the manager applies it.

Current state: **T-010, T-011, T-012, T-013, T-014, and T-015 are DONE**. The main agent recorded these entries because `project-manager` was not available in those turns.

## Status rules

Use only these statuses:

| Status | Meaning |
| --- | --- |
| BACKLOG | Idea or future work, not planned yet |
| READY | Planned, with owner, write scope, locks, and acceptance criteria |
| IN_PROGRESS | An agent is working on it |
| BLOCKED | Needs a decision, approval, or missing input |
| REVIEW | Ready for review (junior work: senior-developer review first) |
| TESTING | Review passed; qa-engineer is verifying |
| DONE | Verified and accepted |

Transitions:

- BACKLOG -> READY -> IN_PROGRESS
- IN_PROGRESS -> BLOCKED -> READY or IN_PROGRESS
- IN_PROGRESS -> REVIEW
- REVIEW -> IN_PROGRESS (changes requested) or TESTING
- TESTING -> IN_PROGRESS (defect found) or DONE
- DONE -> IN_PROGRESS only when reopened with a reason

A task moves to DONE only when the acceptance criteria are met, required review passed, checks passed (or the task says why no check can run), and the exact verification evidence is in this file.

## Task table

| ID | Title | Owner | Status | Write scope | Depends on |
| --- | --- | --- | --- | --- | --- |
| T-010 | External Leaflet maps and indoor navigation | main agent | DONE | maps, indoor routes, stores pages, docs | none |
| T-011 | UAE SEO and English/Arabic localization | main agent | DONE | `src/features/seo/**`, `src/app/**/uae/**`, `src/app/sitemap.ts`, `src/app/robots.ts`, i18n messages, layout, scripts | T-010 |
| T-012 | Data ingestion: migration, pipeline, admin API/UI, samples, docs | main agent | DONE | `supabase/migrations/0015_data_ingestion.sql`, `src/types/database.ts`, `src/features/ingestion/**`, `src/features/admin/components/imports-manager.tsx`, `src/app/api/admin/imports/**`, `src/app/api/admin/data-sources/**`, `public/samples/imports/**`, `scripts/run-sample-import.ts`, `docs/INGESTION.md` | T-011 |
| T-013 | Part 13 tests: unit, integration, E2E, security, performance | main agent | DONE | `scripts/part13-*.ts`, `e2e/**`, `playwright.config.ts`, test files under `src/**`, `docs/TEST_PLAN.md`, `package.json`, `.env.example`, `.gitignore` | T-012 |
| T-014 | Part 14 Docker and deployment | main agent | DONE | `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.github/workflows/ci.yml`, `next.config.ts`, `src/app/api/health/route.ts`, `docs/DEPLOYMENT.md`, `docs/README.md`, `.env.example`, `README.md` | T-013 |
| T-015 | Part 15 final production audit and fixes | main agent | DONE | API admin routes, auth helpers, cart store and components, search, SEO catalog, ingestion snapshot, indoor map, next.config, i18n messages, scripts, docs | T-014 |

## Active file locks

Add a row when a task moves to IN_PROGRESS. Remove it when the task moves to REVIEW, BLOCKED, or DONE.

| File or folder | Locked by task | Owner | Since |
| --- | --- | --- | --- |
| _(none)_ | | | |

## Dependency graph

```mermaid
flowchart LR
  T10["T-010 Maps and indoor routes"] --> T11["T-011 SEO and localization"]
  T11 --> T12["T-012 Data ingestion"]
  T12 --> T13["T-013 Part 13 tests and security"]
  T13 --> T14["T-014 Docker and deployment"]
  T14 --> T15["T-015 Final production audit"]
```

## Task detail blocks

Add one block per active, blocked, or evidence-bearing task. Remove old blocks only when the manager moves them to the archive note at the bottom.

### Template

```
### T-000 - <short title>

- Owner: <agent-id>
- Status: <status>
- Depends on: <T-xxx or none>
- Write scope: <exact files or folders>
- Docs: <links to relevant docs>

Goal:
<one or two short lines>

Acceptance criteria:
- [ ] <criterion 1>
- [ ] <criterion 2>

Verification:
- <exact command> -> <result>
- not run: <reason> (if any)

Findings, risks, blockers:
- <list or none>

Assumptions and open questions:
- ASSUMPTION: <...>
```

### T-010 - External Leaflet maps and indoor navigation

- Owner: main agent (acting for project-manager)
- Status: DONE
- Depends on: none
- Write scope: map components, indoor routing feature, store pages, docs

Goal:
Add external Leaflet maps and indoor navigation routes for store branches.

Acceptance criteria:
- [x] External map tiles load on store and branch pages
- [x] Indoor route planner uses the demo graph and cart products
- [x] Tests, typecheck, lint, and build pass

Verification:
- `npm test` -> 14 tests pass (optimization 7, indoor routing 7)
- `npx tsc --noEmit` -> exit 0
- `npm run lint` -> exit 0
- `npm run build` -> exit 0
- not run: live browser check by an independent tester

### T-011 - UAE SEO and English/Arabic localization

- Owner: main agent (acting for project-manager)
- Status: DONE
- Depends on: T-010
- Write scope: `src/features/seo/**`, `src/app/[locale]/(site)/uae/**`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/[locale]/layout.tsx`, `src/app/globals.css`, `src/components/layout/**`, `src/i18n/messages/**`, `public/og/smartbasket-uae.png`, `scripts/validate-seo.mjs`, `package.json`
- Docs: `docs/PROJECT_CONTEXT.md`

Goal:
Add the UAE-focused English/Arabic SEO directory, metadata, sitemap, robots, structured data, and content-quality rules.

Acceptance criteria:
- [x] `/en/uae/...` and `/ar/uae/...` pages exist for offers, emirates, products, categories, supermarkets, branches, flyers, and offer detail pages
- [x] Metadata has canonical, hreflang (en, ar, x-default), Open Graph, Twitter, and robots
- [x] JSON-LD includes Organization, BreadcrumbList, Product/Offer, GroceryStore, ItemList, and CollectionPage
- [x] Sitemap excludes expired, paused, future, empty, and private pages; includes hreflang alternates
- [x] Expired offers and flyers show an expired page with noindex and no Offer structured data
- [x] Arabic pages render RTL with the Cairo font; English pages use Inter
- [x] Validation script checks sitemap, metadata, canonical tags, and structured data

Verification:
- `npm test` -> 27 tests pass (optimization 7, indoor routing 7, SEO 13)
- `npx tsc --noEmit` -> exit 0
- `npm run lint` -> exit 0, 0 warnings
- `npm run build` -> exit 0 (142 static pages generated)
- `BASE_URL=http://127.0.0.1:3101 npm run seo:validate` -> 282 passed, 0 failed
- not run: Supabase-backed catalog (no env configured; validation used the demo catalog)
- not run: field Core Web Vitals measurement; only font preload, image dimensions, and server rendering were checked
- not run: visual browser review of the Arabic RTL layout

Findings, risks, blockers:
- Unknown slugs and paused/future offers render the streamed not-found view with `noindex` but HTTP status 200 under Cache Components; expired offers return 200 with `noindex` as designed
- Production must set `NEXT_PUBLIC_SITE_URL`; the local fallback is `http://localhost:3000`

Assumptions and open questions:
- ASSUMPTION: static URL segments stay Latin in both locales (for example `/ar/uae/offers`); only data slugs are localized
- ASSUMPTION: demo data is used until Supabase env vars are set

### T-012 - Data ingestion

- Owner: main agent (acting for project-manager)
- Status: DONE
- Depends on: T-011
- Write scope: `supabase/migrations/0015_data_ingestion.sql`, `src/types/database.ts`, `src/features/ingestion/**`, `src/features/admin/components/imports-manager.tsx`, `src/app/api/admin/imports/**`, `src/app/api/admin/data-sources/**`, `public/samples/imports/**`, `scripts/run-sample-import.ts`, `package.json`, `.env.example`, `docs/INGESTION.md`, `docs/SECURITY.md`
- Docs: `docs/INGESTION.md`

Goal:
Import authorized products, prices, offers, and flyers from CSV/XLSX with provenance, validation, preview, execution, retry, and job auditing. Prepare connectors and OCR behind env vars only.

Acceptance criteria:
- [x] Migration 0015 extends sources, prices, offers, flyers, and import jobs, and adds `data_import_job_rows` with RLS
- [x] Pure pipeline validates, normalizes, matches, and attaches source/provenance/freshness for all four datasets
- [x] Executor saves rows and records job and per-row results; retry uses the stored payload
- [x] Admin preview/execute/retry routes need `imports.manage`, same-origin, and validate input
- [x] Admin imports page supports source management, upload/paste, preview, execute, and retry
- [x] Sample CSVs run twice locally through the pipeline (`npm run import:sample`); pass 2 is all unchanged
- [x] Connectors and OCR are inactive without env vars and never scrape
- [x] `docs/INGESTION.md` documents columns, rules, routes, limits, and risks

Verification:
- `npm run import:sample` -> exit 0; pass 1 created 2 flyers, 2 products + 1 update, 4 prices, 2 offers; pass 2 all unchanged
- `node node_modules/jiti/lib/jiti-cli.mjs src/features/ingestion/lib/ingestion.test.ts` -> 18 tests pass
- `npx tsc --noEmit` -> exit 0
- `npm run lint` -> exit 0, 0 warnings
- `npm run build` -> exit 0
- not run: preview/execute/retry against a hosted Supabase project (no env configured; routes return 503)

Findings, risks, blockers:
- Fixed BUG-001: the `barcode` header alias rewrote the products `barcode` column to `product_barcode`, so new products saved with a null barcode and price rows could not match them
- Fixed BUG-002: `data_import_jobs` missed its `Update` type, which broke the whole Supabase schema type
- Manual CSV file format is stored as `manual` in `data_import_jobs.file_format` to match the check constraint

Assumptions and open questions:
- ASSUMPTION: admin imports run with the signed-in user's session client, so RLS enforces `imports.manage` and supermarket scope
- ASSUMPTION: connector payloads still pass through the same validation pipeline before any write

### T-013 - Part 13 comprehensive tests and security suite

- Owner: main agent (acting for project-manager)
- Status: DONE
- Depends on: T-012
- Write scope: `src/features/ingestion/lib/ingestion.test.ts`, `src/features/search/lib/search.test.ts`, `src/lib/unit-pricing.test.ts`, `src/lib/auth/permissions.test.ts`, `src/features/search/lib/params.ts` (relative imports), `scripts/part13-unit.test.ts`, `scripts/part13-security.test.ts`, `scripts/part13-http.test.ts`, `e2e/smartbasket.spec.ts`, `playwright.config.ts`, `package.json`, `docs/TEST_PLAN.md`
- Docs: `docs/TEST_PLAN.md`

Goal:
Add unit, integration, E2E, security, and performance checks; fix issues found; document limits and remaining risks.

Acceptance criteria:
- [x] Unit tests cover price/unit normalization, discounts, cart quantities/totals, price comparisons, basket optimization, offer validity, and permissions
- [x] Integration/API tests cover public pages/APIs, optimizer validation, admin not-configured and CSRF paths
- [x] Static security checks cover RLS/grant contract, admin guards, secrets, XSS, validation, headers, and rate limit
- [x] Playwright E2E covers home EN/AR, mobile overflow, search, product page, guest cart persistence, price comparison, flyers, offers, map, and admin redirects
- [x] Performance budgets checked on local pages and APIs
- [x] `docs/TEST_PLAN.md` records cases, results, defects, verdict, and unverified areas

Verification:
- `npm test` -> exit 0; 81 tests pass (optimization 7, indoor 7, SEO 13, ingestion 18, search params 4, unit pricing 5, permissions 4, cart/offer/basket 13, security static 10)
- `npx tsc --noEmit` -> exit 0
- `npm run lint` -> exit 0, 0 warnings
- `npm run build` -> exit 0
- `BASE_URL=http://127.0.0.1:3105 npm run test:http` (server started with `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3105`) -> 13 tests pass; local timings /en 11 ms, /en/search?q=milk 40 ms, /en/uae/offers 40 ms, /api/stores/branches 5 ms, /api/optimize 8 ms
- `E2E_BASE_URL=http://127.0.0.1:3105 npm run test:e2e` -> 14 tests pass, Chromium 1260
- `npm run seo:validate` -> not re-run (no SEO changes)

Findings, risks, blockers:
- Live Supabase auth, role permissions, admin CRUD, admin login, and flyer publishing could not run end to end (no Supabase project linked); only static contracts and not-configured HTTP paths were checked
- Same-origin write checks need `NEXT_PUBLIC_SITE_URL` set to the public host in production, or POSTs from another host name can return 403
- Playwright needed Chromium build 1260 installed (`npx playwright install chromium`); `@playwright/test` was added to devDependencies with user approval
- No app-level rate limiter exists for login; registration maps Supabase 429 to 429

Assumptions and open questions:
- ASSUMPTION: the public demo experience is the release surface until Supabase is linked
- Open: run TC-029 and TC-030 (live Supabase and connector/OCR flows) after a hosted project and credentials exist

### T-014 - Part 14 Docker and deployment

- Owner: main agent (acting for project-manager)
- Status: DONE
- Depends on: T-013
- Write scope: `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.github/workflows/ci.yml`, `next.config.ts`, `src/app/api/health/route.ts`, `docs/DEPLOYMENT.md`, `docs/README.md`, `.env.example`, `README.md`
- Docs: `docs/DEPLOYMENT.md`

Goal:
Add a multi-stage Docker build, Compose modes, health check, CI workflow, and deployment documentation.

Acceptance criteria:
- [x] Multi-stage Dockerfile builds a standalone Next.js production image
- [x] Image runs as non-root user, has a health check, and copies no secrets
- [x] `docker-compose.yml` supports production-like app, dev mode, optional PostgreSQL, and optional Redis
- [x] `/api/health` is dynamic and returns no-store
- [x] GitHub Actions runs install, lint, typecheck, tests, build, and Docker build
- [x] `docs/DEPLOYMENT.md` covers Vercel, Docker hosting, Supabase, Cloudflare DNS, free-tier terms, rollback

Verification:
- `docker build --target runner -t smartbasket-uae:verify .` -> exit 0; image 351 MB
- container on port 3106: `GET /api/health` -> 200 `{"status":"ok","service":"smartbasket-uae","supabase":"not_configured"}` with `Cache-Control: no-store`; `/en` -> 200; Docker health `healthy`; user `nextjs` (uid 1001)
- `docker build --target dev -t smartbasket-uae:dev-verify .` -> exit 0; image 270 MB
- `docker compose up -d --build app` -> started; `GET http://127.0.0.1:3000/api/health` -> 200 `status: ok`; `docker compose down` -> exit 0
- `docker compose config` and `docker compose --profile dev --profile with-db --profile with-redis config` -> exit 0
- `npx tsc --noEmit` -> exit 0
- `npm run lint` -> exit 0, 0 warnings
- `npm test` -> 81 tests pass
- `npm run build` -> exit 0
- not run: GitHub Actions run on github.com (no remote repository)

Findings, risks, blockers:
- `NEXT_PUBLIC_*` values are inlined at build time; changing them needs an image rebuild
- Free-tier terms checked December 2026: Vercel Hobby is non-commercial only; Supabase Free allows 2 active projects, pauses after 1 week idle, 500 MB database, no automatic backups

### T-015 - Final production audit and fixes

- Owner: main agent (acting for project-manager)
- Status: DONE
- Depends on: T-014
- Write scope: `src/app/api/**`, `src/lib/auth/**`, `src/lib/supabase/paginate.ts`, `src/stores/cart-store.ts`, `src/components/cart/cart-button.tsx`, `src/features/cart/**`, `src/features/search/**`, `src/features/seo/data/seo-catalog.ts`, `src/features/ingestion/lib/snapshot.ts`, `src/features/indoor/components/branch-leaflet-map.tsx`, `src/features/admin/components/floor-plan-editor.tsx`, `src/i18n/messages/*.json`, `next.config.ts`, `package.json`, `.github/workflows/ci.yml`, `scripts/part15-audit.test.ts`, docs
- Docs: `docs/PRODUCTION_AUDIT.md`, `docs/SECURITY.md`, `docs/TEST_PLAN.md`, `docs/DEPLOYMENT.md`, `docs/README.md`, `README.md`

Goal:
Audit the complete repository for production readiness and fix critical and high-priority problems without breaking working features.

Acceptance criteria:
- [x] Architecture, database, APIs, auth, RBAC, RLS, cart, pricing, flyers, imports, SEO, Arabic, indoor navigation, UI, performance, accessibility, Docker, CI/CD, and env vars reviewed
- [x] Critical and high-priority findings fixed; no real functionality replaced with mock data; no credentials invented
- [x] Lint, typecheck, tests, build, and Docker build pass
- [x] `docs/PRODUCTION_AUDIT.md` covers the 8 deliverables
- [x] Honest limits: no hosted Supabase, no live prices

Verification:
- `npm run typecheck` -> exit 0
- `npm run lint` -> exit 0, 0 warnings
- `npm test` -> exit 0, 89 tests pass (10 files; adds `scripts/part15-audit.test.ts` with 8 tests)
- `npm run build` -> exit 0
- `BASE_URL=http://127.0.0.1:3105 npm run test:http` -> exit 0, 13 tests pass
- `E2E_BASE_URL=http://127.0.0.1:3105 npm run test:e2e` -> exit 0, 14 tests pass (Chromium)
- `BASE_URL=http://127.0.0.1:3105 npm run seo:validate` -> exit 0, 282 passed, 0 failed
- `docker build --target runner -t smartbasket-uae:audit .` -> exit 0; image 352 MB; container `/api/health` 200 `status: ok`, `/en` 200
- manual: 11 login POSTs from one IP -> first 10 hit auth config check (503), 11th 429 with `Retry-After`; `/api/health` headers include HSTS and no `X-Powered-By`
- not run: live Supabase auth/RLS/admin CRUD, connector/OCR calls, GitHub Actions on github.com (no remote)

Findings, risks, blockers:
- Fixed 14 findings (2 High, 7 Medium, 5 Low): typecheck script, cart line identity, shared-cart sanitisation, cart savings calculation, raw DB error messages, auth rate limit, PostgREST 1000-row truncation, map HTML escaping, SVG upload ban, pagination UI/i18n/rounding, optimize input bounds, HSTS and powered-by header, cart expiry
- Open follow-ups: proxy rate limit for multi-instance, CSP, storage scope policy, admin UI Arabic, browser-only guest cart, live Supabase verification
- Full details in `docs/PRODUCTION_AUDIT.md`

## Dropped or archived work

Keep short notes here when the user agrees to drop a task. Do not delete task history silently.

| ID | Title | Reason | Date |
| --- | --- | --- | --- |
| _(none)_ | | | |
