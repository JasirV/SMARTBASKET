# Production Readiness Audit (Part 15)

Date: 2026-12-28. Owner: `devops-engineer` / `security-engineer` duties, written by the main agent.
Scope: complete SmartBasket UAE repository at the end of Part 14, reviewed for architecture, database, APIs, auth, RBAC, RLS, guest cart, price comparison, flyers, data imports, SEO, Arabic localization, indoor navigation, responsive UI, performance, accessibility, Docker, CI/CD, and environment variables.

No real supermarket prices are available. The public site uses clearly marked sample data until a Supabase project and authorized data sources are connected.

## 1. Final architecture summary

- **Modular monolith**: Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, next-intl (`en`, `ar` RTL). Pages are thin; business rules live in `src/features/*/lib`, shared helpers in `src/lib`, data access in feature modules.
- **Data and auth**: Supabase PostgreSQL (15 migrations, 26 tables, RLS on every table, guard triggers, append-only audit/price history, 6 roles, 11 permissions, supermarket scope). Types in `src/types/database.ts`. Browser uses server API routes; session cookies are HttpOnly/SameSite=Lax.
- **Public surface**: localized home, search (`search_catalog_products` RPC, full-text and filters), UAE SEO directory (offers, flyers, products, categories, supermarkets, branches, emirates), store map pages, cart with sample price comparison, sitemap/robots, JSON-LD metadata.
- **Admin surface**: protected pages and APIs for supermarkets, branches, categories, products, offers, flyers, flyer pages, price history, indoor maps (sections, nodes, edges, product locations, floor-plan upload), imports (preview/execute/retry), data sources, users, roles, permissions, reports, audit, and profile settings.
- **Ingestion**: pure 12-step pipeline (CSV/XLSX/manual), validation, normalization, matching, provenance, job rows, retry from stored payload, optional connectors/OCR behind env vars only.
- **Runtime**: `output: "standalone"`, multi-stage Docker image, non-root user, `/api/health`, Compose modes (prod, dev, optional Postgres, optional Redis), GitHub Actions CI (install, lint, typecheck, tests, build, Docker build).
- **Fallback behaviour**: without Supabase env values, public pages use demo data; auth pages show a not-configured notice; admin pages redirect to login; admin APIs return 503.

## 2. Completed feature list

| Area | State |
| --- | --- |
| Foundation UI, EN/AR routing, RTL, design tokens | Complete |
| Supabase schema, RLS, RBAC, scope, audit, reports | Complete (SQL validated locally with PGlite; not run on a hosted project) |
| Auth (login, register, logout, email callback, `/api/auth/me`) | Complete (needs Supabase env) |
| Admin CRUD and admin UI | Complete (needs Supabase env; admin UI not reviewed with live data) |
| Search and filters (SQL RPC + demo fallback) | Complete |
| Guest cart (browser local storage, share link, TTL) | Complete (client-side only; no server cart API) |
| Price comparison and basket optimizer | Complete for demo catalog; deterministic subset enumeration |
| SEO directory, metadata, sitemap, robots, JSON-LD | Complete |
| Indoor navigation (Leaflet map, Dijkstra + 2-opt, SVG floor plan) | Complete with demo graph |
| Data ingestion (CSV/XLSX, preview, execute, retry, jobs, sources) | Complete; connectors and OCR inactive without credentials |
| Docker, Compose, health endpoint, CI/CD | Complete |
| Tests (unit, static security, HTTP, Playwright E2E, SEO) | Complete for the demo surface and guard paths |

## 3. Test report

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npm run typecheck` | Exit 0 |
| Lint | `npm run lint` | Exit 0, 0 warnings |
| Unit and static security tests | `npm test` | Exit 0, 89 tests pass (7 optimization, 7 indoor, 13 SEO, 18 ingestion, 4 search params, 5 unit pricing, 4 permissions, 13 cart/offer/basket, 10 security static, 8 Part 15 audit) |
| Build | `npm run build` | Exit 0 |
| HTTP integration/security/performance | `BASE_URL=http://127.0.0.1:3105 npm run test:http` | Exit 0, 13 tests pass |
| Playwright E2E (Chromium) | `E2E_BASE_URL=http://127.0.0.1:3105 npm run test:e2e` | Exit 0, 14 tests pass |
| SEO validation | `BASE_URL=http://127.0.0.1:3105 npm run seo:validate` | Exit 0, 282 passed, 0 failed |
| Docker production image | `docker build --target runner -t smartbasket-uae:audit .` | Exit 0 | Image 352 MB; container on 3109: `/api/health` 200 `status: ok`, `/en` 200, then removed |
| Live login rate limit (manual) | 11 login POSTs from one IP | First 10 reached auth config check (503); 11th returned 429 with `Retry-After` |
| Security headers (manual) | `curl -sI /api/health` | HSTS, nosniff, DENY, no-store present; no `X-Powered-By` |

Not run: live Supabase auth/RLS/admin CRUD/admin login/flyer publishing, live connector/OCR calls, real-device accessibility audit, load test, multi-instance cache test, GitHub Actions on github.com (no remote).

## 4. Security findings

### Fixed in Part 15

| ID | Severity | Finding | Fix |
| --- | --- | --- | --- |
| F-01 | High | No `typecheck` npm script although the release checklist and CI used `npx tsc --noEmit` | Added `typecheck` script; CI runs `npm run typecheck` |
| F-02 | High | Cart sheet keyed lines by product ID only; minus/plus/remove with no store name changed or removed every store line of the same product | Lines keyed by product + supermarket; actions pass the store; store name shown in the sheet |
| F-03 | Medium | Shared cart link (`?share=`) trusted arbitrary quantities, prices, and strings | `decodeCart` sanitises all fields, clamps quantity 1..999, caps 100 lines, rejects bad rows; store also clamps |
| F-04 | Medium | Cart "Lowest total" equalled the estimated total, so savings were always zero | Lowest total now uses the cheapest sample option per product; savings is the real difference (sample data only) |
| F-05 | Medium | 33 admin API routes returned raw Supabase/Postgres error messages (48 places) | Added `dbErrorToResponse()`; maps duplicate, foreign-key, check, permission, and not-found codes to safe messages; unknown errors return generic 500 |
| F-06 | Medium | No app-level rate limit on login/register | In-memory fixed-window limiter per client IP: login 10 per 5 min, register 10 per 10 min; returns 429 with `Retry-After` |
| F-07 | Medium | SEO catalog and import snapshot loaded one PostgREST page (default 1000 rows); larger catalogs were silently truncated | Added `fetchAllPages()` with stable `order("id")`; SEO flyer pages fetched in chunks of 100 |
| F-08 | Medium | Leaflet marker HTML built from store name without escaping; map had `role="application"` | HTML-escape marker initials; map uses `role="region"` |
| F-09 | Medium | Floor-plan upload accepted SVG on a public bucket | SVG rejected (PNG, JPEG, WebP only); upload errors return a generic message |
| F-10 | Low | Search rendered a button for every page (up to 500); demo discount rounding was inconsistent; dead code in demo search | Windowed pagination with ellipsis and labels; whole-percent rounding; dead code removed |
| F-11 | Low | `/api/optimize` accepted unbounded arrays, strings, and quantities | Item limit 100, string/quantity bounds, no-store response |
| F-12 | Low | `/ar/cart` and search had hardcoded English strings; pagination nav had no accessible name | Added EN/AR keys for cart comparison, share label, and search pagination/errors; key parity is 569/569 |
| F-13 | Low | HSTS missing; `X-Powered-By` sent | Added HSTS header; disabled `X-Powered-By` |
| F-14 | Low | Removing a cart line kept a stale expiry value | Expiry now kept until the cart is cleared or expires |

### Open (accepted or follow-up)

| ID | Severity | Finding | Recommendation |
| --- | --- | --- | --- |
| S-01 | Medium | Rate limiter is in memory per instance and reads `x-forwarded-for`; no account lockout | Add rate limiting at the reverse proxy or host; use a shared store if running several instances |
| S-02 | Medium | No Content-Security-Policy header | Add a nonce-based CSP; test Leaflet, next-intl, and font loading first |
| S-03 | Medium | Storage policy for floor-plan uploads checks `stores.manage` but not supermarket scope; the API route does check scope | Tighten the storage policy with a path or map-owner check |
| S-04 | Low | `/api/admin/settings` is a self-service profile endpoint (session required, no staff permission); RLS allows own-profile updates | Path is confusing; consider `/api/profile` |
| S-05 | Low | Guest cart tables exist in the database but the app keeps carts in local storage only | Add server cart API if cross-device carts are needed |
| S-06 | Low | Admin UI contains hardcoded English strings on `/ar/admin/*` | Localize admin pages in a follow-up |
| S-07 | Info | No live Supabase auth, RLS runtime, admin CRUD, or connector/OCR tests | Run TC-029 and TC-030 when credentials exist |

## 5. Deployment instructions

1. Read `docs/DEPLOYMENT.md` for Vercel, Docker hosts, Supabase, Cloudflare DNS, and rollback.
2. Set public env values at build time: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Set `SUPABASE_SERVICE_ROLE_KEY` at runtime only.
3. Build and push the Docker image from `Dockerfile` (target `runner`) or use `docker compose up --build`.
4. Run `npm run db:push` against the Supabase project; add `<app-url>/api/auth/callback` to Auth redirect URLs; assign the first `super_admin` in the SQL editor.
5. Health check path: `/api/health`.
6. CI runs install, lint, typecheck, tests, build, and Docker build on pushes to `main` and pull requests.

## 6. Environment variables

| Name | Required | Scope | Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Production yes | Build time | No trailing slash; used for canonical URLs and same-origin checks |
| `NEXT_PUBLIC_SUPABASE_URL` | For auth/data | Build time | Public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For auth/data | Build time | Public |
| `SUPABASE_SERVICE_ROLE_KEY` | Trusted server tasks | Runtime only | Secret; never a build arg, never `NEXT_PUBLIC_` |
| `INGESTION_*`, `D4D_*` | No | Runtime | Inactive when empty |
| `OCR_API_URL`, `OCR_API_KEY`, `OCR_PROVIDER` | No | Runtime | OCR disabled when empty |
| `PORT`, `HOSTNAME` | No | Runtime | Container defaults 3000 and 0.0.0.0 |
| Compose-only: `APP_PORT`, `DEV_PORT`, `POSTGRES_*`, `REDIS_PORT` | No | Local | Compose defaults; local development only |

See `.env.example`. Never commit real values.

## 7. Known limitations

- No hosted Supabase project: auth, RLS with real tokens, admin CRUD, admin login/roles, and flyer publishing are not verified end to end.
- No live prices or offers. Home, search, SEO pages, cart, price comparison, and indoor maps use clearly marked demo data until Supabase is connected and populated through authorized imports.
- Connectors and OCR require provider credentials and permission; they never scrape.
- Basket optimization is exact subset enumeration over the sample catalog; it does not model routes, stock, or quantity discounts.
- Guest cart is browser-only (local storage, 7-day expiry); the database cart tables are unused.
- Rate limiting is single-instance and best-effort; no CSP; admin UI is not fully Arabic-localized.
- No live connector/OCR tests, multi-instance Next.js cache test, or manual screen-reader audit.
- SEO pages, sitemap, and imports are now paged, but very large catalogs will still make sitemap and catalog loaders slower; add caching before large-scale launch.

## 8. Production readiness assessment

**Verdict: READY WITH CONDITIONS for a demo or controlled pilot. Not ready to claim live supermarket prices.**

Conditions before public production launch:
1. Connect a Supabase project, push all 15 migrations, create the first `super_admin`, and run the live auth/RLS/admin checks (TC-029).
2. Set `NEXT_PUBLIC_SITE_URL` to the public HTTPS host before the image build.
3. Put a reverse proxy or host-level rate limit and request limits in front of the app.
4. Import only authorized data sources and keep provenance/freshness fields filled; do not publish live price claims without them.
5. Add a nonce-based CSP and tighten the storage policy for floor plans.
6. Decide on a backup plan for Supabase before relying on production data.

No open CRITICAL or HIGH code issue remains from this audit. The remaining risk is mostly unverified live integrations and provider terms.
