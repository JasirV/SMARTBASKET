# SmartBasket UAE

SmartBasket UAE is a grocery deals and supermarket price comparison platform for UAE residents, inspired by D4D Online.

This repository contains the **foundation release plus authentication and role-based admin access**: the multilingual public site, Supabase Auth sign-in and sign-up, protected admin pages and APIs, server-side role checks, row-level security, and audit logs. Full business logic (flyers, live offers, price comparison, maps, aisle navigation, admin data) comes in later modules.

No live supermarket prices or offers are shown. No fake data is used.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router) with Cache Components |
| Language | TypeScript (strict) |
| UI | React 19, Tailwind CSS v4, shadcn/ui components, Lucide React |
| Localization | next-intl (English and Arabic, RTL) |
| Validation and forms | Zod, React Hook Form, `@hookform/resolvers` |
| Client state | Zustand (temporary basket, persisted in the browser) |
| Backend and data | Supabase (PostgreSQL) via `@supabase/supabase-js` and `@supabase/ssr` |
| Lint | ESLint 10 with `eslint-config-next` |

## Quick start

Requirements: Node.js 20.9 or newer and npm.

```bash
npm install
cp .env.example .env.local   # optional for public pages; required for auth
npm run dev
```

Open http://localhost:3000. It redirects to `/en` (or `/ar` for Arabic).

Scripts:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Type-check the project |
| `npm test` | Run unit and static security tests |
| `npm run test:http` | Run HTTP checks against a running server (`BASE_URL`) |
| `npm run test:e2e` | Run Playwright E2E tests (`E2E_BASE_URL`) |
| `npm run db:reset` | Reset the local Supabase DB (migrations + demo seed) |
| `npm run db:push` | Push pending migrations to the linked Supabase project |
| `npm run db:types` | Regenerate `src/types/database.ts` from the local DB |

Note: if your global npm is old and fails on peer resolution, run the install with a current npm: `npx npm@latest install`.

## Docker

Build and run the production image (multi-stage, standalone output, non-root user):

```bash
docker build \
  --build-arg NEXT_PUBLIC_SITE_URL=http://localhost:3000 \
  -t smartbasket-uae .
docker run --rm -p 3000:3000 --env-file .env.local smartbasket-uae
```

Compose modes:

```bash
docker compose up --build                                  # production-like app on :3000
docker compose --profile dev up --build app-dev            # dev mode with hot reload on :3001
docker compose --profile with-db up -d db                  # optional local PostgreSQL
docker compose --profile with-redis up -d redis            # optional Redis (not required)
```

The health check is `GET /api/health`. `NEXT_PUBLIC_*` values are fixed at build time. Runtime secrets go in env vars, never in the image. Setup, hosting (Vercel, Docker hosts, Supabase, Cloudflare DNS), and CI/CD are in `docs/DEPLOYMENT.md`.

## Environment variables

Copy `.env.example` to `.env.local`. The app runs without Supabase values.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public | Base URL for canonical links, sitemap, robots, and structured data. Default: `http://localhost:3000` |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anonymous key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Secret key for trusted server tasks. Never expose it to the browser and never prefix it with `NEXT_PUBLIC_` |

Never commit `.env.local` or real secrets.

## Database

The Supabase PostgreSQL schema lives in `supabase/migrations/` (12 migrations, 25 tables, and the `active_offers` and `comparison_statistics` views). It covers users, roles, permissions, supermarket manager scope, supermarkets, branches, categories, products, product prices, price history, offers, flyers, flyer pages, guest carts, store maps and navigation, data sources, data import jobs, and audit logs.

- **Migrations only.** Apply schema changes with SQL migrations, not with manual dashboard edits.
- **Row Level Security (RLS).** RLS is on for every table. Public reads see active catalog rows and active offers only. Staff writes need a permission code and, for managers, the assigned supermarket scope. Guest carts and audit logs are server-only.
- **Authentication and RBAC.** Supabase Auth with `@supabase/ssr`. Session cookies are HttpOnly and SameSite=Lax. The server loads roles, permissions, and supermarket scope from the database on each request. There are 6 roles and 11 permissions: `customer`, `supermarket_manager`, `content_editor`, `data_analyst`, `admin`, and `super_admin`. Admin APIs and pages check permissions on the server, and database guard triggers block privilege escalation and self changes.
- **Price history.** `price_history` is append-only. A trigger records each price change.
- **Active offers.** Expired, paused, and draft-flyer offers never appear in public reads or in `active_offers`.
- **Demo seed.** `supabase/seed.sql` holds clearly marked demonstration data only. No row is a live price (`price_verified_at` is NULL).
- **Clients.** Typed clients are in `src/lib/supabase/` (`client.ts`, `server.ts`, and server-only `admin.ts`). Database types are in `src/types/database.ts`.

Setup steps, role and permission model, and RLS details are in `supabase/README.md`. The relationship map and rules are in `docs/DATABASE.md`. The auth flow, protected routes, guard triggers, audit log, and limits are in `docs/SECURITY.md`.

To start: copy `.env.example` to `.env.local`, add the Supabase values, add `<app-url>/api/auth/callback` to the Supabase Auth redirect URLs, link the project (`npx --yes supabase link --project-ref <ref>`), and run `npm run db:push`. Then sign up once and assign the first `super_admin` role in the SQL editor (see `supabase/README.md`). The SQL was validated locally with PGlite (188 checks passed) but has not been pushed to a hosted Supabase project yet.

## Routes

| Route | Description |
| --- | --- |
| `/` | Redirects to the default locale (`/en`) |
| `/en`, `/ar` | Homepage: header with search and location selector, hero, sample offers, flyers, categories, cheapest products, price comparison, savings, UAE city selector, footer |
| `/en/search`, `/ar/search` | Search page skeleton. Reads `?q=` and shows an honest placeholder |
| `/en/login`, `/ar/login` | Sign-in page. Calls `POST /api/auth/login` and signs out non-staff accounts on admin sign-in |
| `/en/register`, `/ar/register` | Registration page. Calls `POST /api/auth/register`. New accounts get the `customer` role |
| `/en/admin/login`, `/ar/admin/login` | Standalone admin sign-in page |
| `/en/admin`, `/ar/admin` | Protected overview (noindex). Redirects to the login page when signed out |
| `/en/admin/users`, `/reports`, `/imports`, `/audit` | Protected admin pages for `users.manage`, `reports.read`, `imports.manage`, and `audit.read` |
| `/api/auth/login`, `/register`, `/logout`, `/me`, `/callback` | Auth endpoints. Login decides the redirect from database roles |
| `/api/admin/users`, `/users/[id]`, `/users/[id]/roles`, `/users/[id]/supermarkets` | Protected user, role, and manager scope management |
| `/api/admin/reports`, `/imports`, `/audit` | Protected report, import, and audit data |
| `/api/health` | Health check. Reports app status and whether Supabase env values exist |
| `/sitemap.xml`, `/robots.txt` | Generated by `src/app/sitemap.ts` and `src/app/robots.ts` |

## Homepage sample content

The homepage shows realistic **sample data only**. Supermarket names (Green Valley Market, FreshOasis, Desert Basket, Gulf Harvest Co., Al Waha Foods), offers, flyers, prices, and counts are fictional and marked "Sample data". They are not live supermarket offers. Sample content lives in `src/features/home/data/sample-data.ts`.

The smart cart is a temporary browser basket (local storage). Product Add buttons and the cart sheet use sample items only. No checkout and no live prices.

## Project structure

```
src/
  app/
    [locale]/
      layout.tsx            Root layout: html lang/dir, metadata, provider
      (site)/               Public pages: home, search
      (auth)/               Auth pages: login, register
      admin/login/          Standalone admin sign-in page
      admin/(protected)/    Protected admin shell, overview, users, reports, imports, audit
      not-found.tsx         Localized 404 page
    api/health/route.ts     Health endpoint
    api/auth/               Login, register, logout, me, and email callback routes
    api/admin/              Protected admin API routes
    sitemap.ts, robots.ts   SEO routes
    globals.css             Tailwind v4 theme and base styles
    icon.svg                Site icon
  components/
    ui/                     shadcn/ui components (button, card, input, label, badge, separator, sheet)
    layout/                 Header, Footer, container, language switcher, location selector, mobile nav
    brand/                  Logo
    search/                 SearchBar
    catalog/                ProductCard, OfferCard, FlyerCard, CategoryCard, SupermarketCard, PriceComparisonCard
    cart/                   CartButton (smart cart sheet) and AddToCartButton
    shared/                 EmptyState, LoadingState, SectionHeading
  features/
    home/                   Hero, homepage sections (offers, flyers, categories, cheapest, compare, savings, cities) and sample data
    auth/                   Zod schemas, login and register forms, sign-out button
    search/                 Search page content
    admin/                  Admin navigation and users manager
  hooks/                    useHydrated
  i18n/                     routing, navigation, request config, en/ar messages
  lib/                      utils (cn), site URL, SEO helpers, Supabase clients (browser, server, server-only admin)
  lib/auth/                 Role constants, server auth loader, API and page guards, audit helper
  stores/                   Zustand temporary cart store
  types/                    Shared domain types (no data) and database.ts (Supabase types)
  proxy.ts                  next-intl locale proxy (Next.js 16 name for middleware)
supabase/
  migrations/               SQL migrations 0001-0012
  seed.sql                  Demonstration data (not live prices)
  README.md                 Database setup, RLS, and roles
```

## Architecture

- **Modular monolith.** Pages stay thin. UI is split into `components/` (shared) and `features/` (one folder per feature). Business rules, validation schemas, data access, and shared types live outside page components.
- **Server Components by default.** Client Components are used only for interactivity: language switcher, mobile navigation sheet, cart indicator, auth forms, and active admin nav link.
- **Localized routing.** `src/i18n/routing.ts` defines `en` and `ar` with prefix `always`. `src/proxy.ts` handles locale negotiation. Arabic pages render with `dir="rtl"`; layouts use logical CSS properties (`ms`, `me`, `ps`, `pe`, `start`, `end`).
- **Supabase is optional at runtime.** `src/lib/supabase/config.ts` checks the public env values. The browser and server clients return `null` when they are missing, so public pages work before a project is connected. Auth pages show a not-configured notice, and protected admin pages redirect to the admin login. Server data access requires `createSupabaseServerClient()`.
- **Server-side auth.** The browser sends login, register, and logout requests to API routes. The server stores the session in HttpOnly cookies (`SameSite=Lax`, `Secure` in production). Roles and permissions come from the database, never from client input. Admin pages and APIs check them on each request, and the database enforces the same rules with RLS and guard triggers.
- **Temporary basket.** `src/stores/cart-store.ts` keeps basket items in local storage without login. It is ready for the basket and comparison modules.
- **SEO ready.** Dynamic localized metadata, canonical URLs, hreflang alternates, Open Graph and Twitter tags, JSON-LD (`WebSite` and `Organization`), `sitemap.xml`, `robots.txt`, and `noindex` on admin and search pages.
- **Security headers.** `next.config.ts` sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`.

## Design tokens

Defined in `src/app/globals.css` and exposed to Tailwind v4 through `@theme inline`:

| Token | Value | Use |
| --- | --- | --- |
| `--primary` | `#166534` | Primary action, brand |
| `--background` | `#F8FAF7` | Page background |
| `--surface` / `--card` | `#FFFFFF` | Cards and panels |
| `--foreground` | `#1F2937` | Main text |
| `--border` | `#E5E7EB` | Borders and dividers |
| `--success` | `#15803D` | Success |
| `--warning` | `#B45309` | Warnings and notices |
| `--error` / `--destructive` | `#B91C1C` | Errors and destructive actions |

The UI is mobile-first, uses large readable type, 44px touch targets on primary controls, visible focus rings, and reduced-motion support.

## What is not built yet

- Supabase project link and live end-to-end auth testing (the code is connected to Supabase Auth, but no project is linked yet)
- Supermarket, branch, flyer, product, and offer data and admin modules
- Product search results and price comparison
- Cheapest supermarket combination logic
- Branch maps and aisle navigation
- App-level rate limiting for login and register

## Team process

This repository also contains a reusable AI development team configuration for Freebuff in `.agents/` and team docs in `docs/`. See `AGENTS.md` and `docs/WORKFLOW.md` for the workflow, agent duties, and task board.
