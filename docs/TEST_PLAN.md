# Test Plan

Owner: `qa-engineer` (the main agent wrote this file because `qa-engineer` was not available in this turn).

## 1. Scope

- Feature or task: T-012 (data ingestion, Part 12), T-013 (comprehensive tests and security suite, Part 13), and T-015 (final production audit, Part 15).
- In scope: unit tests, static security contract checks, HTTP integration and security checks against the production build, Playwright E2E on the public demo experience and admin guards, performance budgets on local pages/APIs, ingestion sample run.
- Out of scope: live Supabase auth, RLS runtime checks with real JWT tokens, admin CRUD against a hosted database, admin login/roles E2E, flyer publishing E2E, real connector calls, OCR provider calls, external Core Web Vitals measurement.
- Acceptance criteria source: the Part 12 and Part 13 task descriptions.

## 2. Test approach

| Test type | Needed? | Tool or command | Notes |
| --- | --- | --- | --- |
| Unit | Yes | `npm test` | Node test runner via jiti. No extra test dependency. |
| Static security checks | Yes | `npm test` (`scripts/part13-security.test.ts`) | SQL migrations, route guards, secrets, XSS, validation, headers, rate limit. |
| Integration / API | Yes | `npm run test:http` with `BASE_URL` | Needs a running server. Admin routes are checked in the "not configured" state. |
| End-to-end | Yes | `npm run test:e2e` | Playwright with cached Chromium. Public flows and admin redirects only. |
| Responsive | Yes (small) | Playwright mobile viewport test | Checks 390x844 homepage for horizontal overflow. |
| Accessibility | No | - | Not in scope for Part 13. |
| Regression | Yes | `npm test` + build | Existing 27 tests stay green; build exit 0. |

## 3. Environment

- Environment: local production build (`npm run build`, `npm run start -- -p 3105`), Windows 11, Node.js.
- Test data: fictional demo catalog in `src/features/search/data/demo-catalog.ts` and sample CSVs in `public/samples/imports/`.
- Prerequisites: no Supabase env values set. `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3105` for HTTP/E2E because same-origin writes compare the Origin host with the site URL. `@playwright/test` installed with Chromium for E2E.

## 4. Test cases

| ID | Title | Precondition | Steps | Test data | Expected | Actual | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TC-001 | CSV parse, aliases, dataset barcode column | None | Run ingestion unit tests | quoted CSV, products/prices | Correct headers and values | Pass | Pass |
| TC-002 | Normalize prices, units, sizes, dates, names | None | Run ingestion unit tests | Arabic digits, `500 g`, `1.5 L`, dates | Normalized values | Pass | Pass |
| TC-003 | Product/offer/flyer validation | None | Run ingestion unit tests | missing source ref, bad URL, bad status | Errors and warnings as expected | Pass | Pass |
| TC-004 | Pipeline create/update/unchanged/duplicate | Sample catalog | Run ingestion unit tests | product, price, offer, flyer rows | Correct summary and provenance | Pass | Pass |
| TC-005 | Executor save and job record | Sample catalog | Run ingestion unit tests | memory writer | Job succeeded, rows recorded, re-import unchanged | Pass | Pass |
| TC-006 | Sample import two passes | None | `npm run import:sample` | `public/samples/imports/*.csv` | Pass 1 creates, pass 2 all unchanged | Pass | Pass |
| TC-007 | Connectors and OCR inactive without env | None | Run ingestion unit tests | empty env, fake fetch | Not configured, valid JSON parsed | Pass | Pass |
| TC-008 | Unit price and discounts | None | Run unit-pricing tests | g/kg/ml/l/piece cases | Correct basis, rounding, invalid rejected | Pass | Pass |
| TC-009 | Cart quantities, grouping, share round-trip | None | Run part13 unit tests | 3 cart lines, tampered share | Counts, groups, tamper rejected | Pass | Pass |
| TC-010 | Offer/flyer validity rules | None | Run part13 unit tests | active, future, expired, paused, draft flyer | Correct state | Pass | Pass |
| TC-011 | Basket optimization | None | Run unit + part13 tests | multi-store, travel cost, invalid offers, missing item | Cheapest complete basket, exact totals | Pass | Pass |
| TC-012 | Permissions and admin nav | None | Run permissions tests | role map, scopes | Customer none, admin all, manager scoped | Pass | Pass |
| TC-013 | SQL RLS and grants contract | None | `npm test` security file | migrations 0001-0015 | Every table enables RLS; ingestion table has policy and grants | Pass | Pass |
| TC-014 | Admin route guards and CSRF | None | `npm test` security file + HTTP tests | all admin routes | Permission guard on every route; same-origin on writes; cross-origin POST 403 | Pass | Pass |
| TC-015 | Secrets and XSS static checks | None | `npm test` security file | client components, JSON-LD | No service-role key in client code; JSON-LD escapes `<` | Pass | Pass |
| TC-016 | Public pages and security headers (EN/AR) | Server running | HTTP tests | `/en`, `/ar` | 200, lang/dir, nosniff, DENY, referrer policy | Pass | Pass |
| TC-017 | Search, filters, pagination | Server running | HTTP tests | `q=milk`, filters, page 2 | 200 and results | Pass | Pass |
| TC-018 | XSS and SQL injection in search query | Server running | HTTP tests | script tag, `' OR 1=1; drop table` | 200, not reflected raw, no SQL error | Pass | Pass |
| TC-019 | SEO pages and expired noindex | Server running | HTTP tests | product, flyer, store, category, emirate | 200, canonical; expired flyer noindex | Pass | Pass |
| TC-020 | Public APIs and optimizer validation | Server running | HTTP tests | branches city filter, invalid/valid optimize body | 200/400 as expected | Pass | Pass |
| TC-021 | Admin APIs without auth config | Server running | HTTP tests | GET/POST admin routes | 503 `auth_not_configured`; cross-origin 403 | Pass | Pass |
| TC-022 | Register input validation | Server running | HTTP tests | bad email and short password | 400 before auth config | Pass | Pass |
| TC-023 | Admin page redirects | Server running | HTTP tests + E2E | `/en/admin`, `/en/admin/imports` | Redirect to `/en/admin/login`; notice shown, no form | Pass | Pass |
| TC-024 | E2E home EN/AR and mobile layout | Server running | Playwright | EN, AR, 390x844 | Hero visible, RTL, no horizontal overflow | Pass | Pass |
| TC-025 | E2E search and product page | Server running | Playwright | `milk`, milk product page | Results with price details, add button | Pass | Pass |
| TC-026 | E2E guest cart persistence and comparison | Server running | Playwright | add milk, reload, compare prices | Cart persists in localStorage; recommendation shown; quantity change persists | Pass | Pass |
| TC-027 | E2E flyers, offers, stores map | Server running | Playwright | active/expired flyer, offers, stores | Pages render; expired noindex; Leaflet map visible | Pass | Pass |
| TC-028 | Performance budgets (local) | Server running | HTTP tests | `/en`, search, offers, branches, optimize | Under budget; measured 11/40/40/5/8 ms and HTML < 500 KB | Pass | Pass |
| TC-029 | Live Supabase auth, RLS, admin CRUD, login/roles/flyer publishing E2E | Linked Supabase project | - | - | - | Not run | Blocked (no Supabase env) |
| TC-030 | Real connector and OCR calls | Provider credentials + permission | - | - | - | Not run | Blocked (no credentials) |
| TC-031 | Login and register rate limits | None (unit) / server running | Unit test; 11 login POSTs from one IP | fixed window, 11 attempts | Allowed, then 429 with Retry-After | Unit pass; 10x503 then 429 `Retry-After: 297` | Pass |
| TC-032 | Supabase pagination helper | None | Unit test with fake page reader | 2500 rows; failure on page 2 | 3 pages collected; error plus partial rows | Pass | Pass |
| TC-033 | Cart shared-link sanitisation and clamping | None | Unit test with tampered share payload | bad id, script name, qty 999999, negative price, extra line | Bad lines dropped, qty 999, price null, list capped | Pass | Pass |
| TC-034 | Cart line identity by product and store | None | Code review + E2E cart flow | same product in two stores | Each store line has its own key and actions | Pass (E2E 14/14; two-store UI not visually reviewed) | Pass |
| TC-035 | Search page window and accessible labels | None | Unit test + E2E search | 5, 20 pages; first/middle/last | No ellipsis for small sets; window with first/last; labels present | Pass | Pass |
| TC-036 | Security headers and sanitised DB errors | Server running / static | Header check; `grep` for `error.message` in routes; `npm test` | `/api/health`; 33 admin routes | HSTS present, no X-Powered-By; no raw DB message returned | HSTS and nosniff present; only server-side register message check remains | Pass |

## 5. Check results

| Check | Exact command | Exit code | Result |
| --- | --- | --- | --- |
| Unit + static security | `npm test` | 0 | 89 tests pass (optimization 7, indoor 7, SEO 13, ingestion 18, search params 4, unit pricing 5, permissions 4, cart/offer/basket 13, security static 10, Part 15 audit 8) |
| Typecheck | `npm run typecheck` | 0 | Pass |
| Lint | `npm run lint` | 0 | Pass, 0 warnings |
| Build | `npm run build` | 0 | Pass |
| Sample import | `npm run import:sample` | 0 | Pass 1 creates 2 flyers, 2 products + 1 update, 4 prices, 2 offers; pass 2 all unchanged |
| HTTP integration/security/performance | `BASE_URL=http://127.0.0.1:3105 npm run test:http` | 0 | 13 tests pass |
| E2E | `E2E_BASE_URL=http://127.0.0.1:3105 npm run test:e2e` | 0 | 14 tests pass (Chromium) |
| SEO validation | `BASE_URL=http://127.0.0.1:3105 npm run seo:validate` | 0 | 282 passed, 0 failed (Part 15) |
| Docker production image | `docker build --target runner -t smartbasket-uae:audit .` | 0 | Pass (Part 15) |

## 6. Defects

| ID | Title | Severity | Steps to reproduce | Expected | Actual | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BUG-001 | Products CSV `barcode` column was rewritten to `product_barcode` | MAJOR | Import `public/samples/imports/products.csv`, then price rows for new products | New products keep barcode and match prices | New products saved with null barcode; price rows failed | `npm run import:sample` failure, fixed in `csv.ts` `canonicalHeader(header, dataset)` | Fixed |
| BUG-002 | `data_import_jobs` DB type missed `Update` | MAJOR | Run `npx tsc --noEmit` | Typecheck passes | Whole Supabase schema resolved to `never` (403 errors) | Fixed by adding `Update` to `src/types/database.ts` | Fixed |

## 7. Verdict

- Verdict: PASS WITH RISKS (see `docs/PRODUCTION_AUDIT.md` for the full readiness assessment)
- Open BLOCKER or CRITICAL bugs: none. Open High bugs: none after Part 15.
- Areas not verified and why: live Supabase auth/RLS/admin CRUD/admin login/roles/flyer publishing E2E and live connector/OCR calls are blocked because no Supabase project and no provider credentials are configured. RLS and route guards were checked statically and through the unauthenticated/not-configured HTTP paths only.
- Risks:
  - Same-origin write checks compare `Origin` with the request host or `NEXT_PUBLIC_SITE_URL`. Production must set `NEXT_PUBLIC_SITE_URL` to the public host, or same-origin POST requests from a different host name can return 403.
  - Admin import preview/execute/retry and the upload UI were not exercised against a hosted database.
  - Login and register use an in-memory fixed-window rate limiter (10 per 5 min, 10 per 10 min per IP). It is per instance and reads `x-forwarded-for`; add proxy or host limits for multi-instance production. There is no account lockout.
  - XLSX parsing is a small custom reader; it is unit-tested only indirectly. Large/complex workbooks were not tested.
- Risks accepted by: pending user review.

## 8. Sign-off

- QA: main agent (acting for `qa-engineer`)
- Date: 2026-12-28
