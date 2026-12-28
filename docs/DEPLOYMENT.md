# Deployment

Owner: devops-engineer. This file covers local Docker, production build, Docker-compatible hosting, Vercel, Supabase, Cloudflare DNS, and CI/CD.
Never write real secret values here.

## 1. Overview

- Environments: local development, local production-like Docker, hosted production.
- Runtime: Next.js 16 (App Router) with Node.js 24, `output: "standalone"`.
- Data: Supabase (managed PostgreSQL, Auth, RLS). Supabase stays the database provider.
- The app runs without Supabase values. Auth and admin data stay inactive until Supabase is configured.
- Related docs: `docs/SECURITY.md`, `docs/DATABASE.md`, `docs/INGESTION.md`, `docs/TEST_PLAN.md`.

## 2. Prerequisites

- Required tools: Node.js 24 (20.9+ works), npm, Docker Engine + Docker Compose v2/v5.
- Required accounts (names only): GitHub, Supabase, a hosting provider (Vercel or a Docker host), Cloudflare (DNS).
- Required secrets (variable names only): `SUPABASE_SERVICE_ROLE_KEY`, optional ingestion and OCR tokens. Never commit them.

## 3. Environment variables

Copy `.env.example` to `.env.local` for local runs. For Compose builds, put public build values in `.env` or the shell.

| Name | Purpose | Required | Example (non-secret) | Where set |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public base URL for canonical links, sitemap, structured data, same-origin POST checks | Yes in production | `https://smartbasket.example` | Build time (inlined into the bundle) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | For auth/data | `https://<ref>.supabase.co` | Build time |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (public) | For auth/data | `eyJ...` | Build time |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only admin key | Only trusted server tasks | _(secret)_ | Runtime only |
| `INGESTION_*`, `D4D_*`, `OCR_*` | Optional connector and OCR settings | No | _(empty)_ | Runtime only |
| `PORT` | Container listen port | No (default 3000) | `3000` | Runtime (Dockerfile sets it) |
| `HOSTNAME` | Container bind host | No (default `0.0.0.0`) | `0.0.0.0` | Runtime (Dockerfile sets it) |

Important: Next.js inlines `NEXT_PUBLIC_*` values at build time. Set them when the image is built, not only at run time.
If `NEXT_PUBLIC_SITE_URL` is wrong at build time, canonical links and same-origin POST checks use the wrong host.
Server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, tokens) are read at runtime. Never pass them as build args.

## 4. Build

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

- Build output: `.next/standalone` (server + minimal `node_modules`), `.next/static`, and `public/`.
- Production start without Docker: `npm run start` (or `node .next/standalone/server.js` after copying static files).
- Checks: lint, `npm run typecheck`, 89 unit/security tests (`npm test`), and build. HTTP tests (`BASE_URL=... npm run test:http`), E2E (`E2E_BASE_URL=... npm run test:e2e`), and SEO validation (`BASE_URL=... npm run seo:validate`) run against a started production server.

## 5. Docker

### Production image

```bash
docker build \
  --build-arg NEXT_PUBLIC_SITE_URL=https://smartbasket.example \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key> \
  -t smartbasket-uae .

docker run --rm -p 3000:3000 --env-file .env.local smartbasket-uae
```

- Multi-stage build: `deps` -> `builder` -> `runner` (plus `dev` for local development).
- The runner image contains only `public/`, `.next/standalone`, and `.next/static`. No source, tests, or `.env` files.
- The app runs as non-root user `nextjs` (uid 1001). The image has a `HEALTHCHECK` on `/api/health`.
- `.dockerignore` blocks `.env*`, `node_modules`, `.next`, tests, docs, and tooling folders. Secrets are never copied into the image.

### Docker Compose

| Command | Mode | Port |
| --- | --- | --- |
| `docker compose up --build` | Production-like `app` (target `runner`) | 3000 |
| `docker compose --profile dev up --build app-dev` | Development with hot reload, source bind-mounted | 3001 |
| `docker compose --profile with-db up -d db` | Optional local PostgreSQL 17 | 5432 |
| `docker compose --profile with-redis up -d redis` | Optional Redis 7 | 6379 |

- Supabase remains the managed database provider. The app does not connect to the optional `db` or `redis` services.
- Redis is not required for the MVP. Nothing in the app reads `REDIS_URL`.
- Compose reads build args from the shell or a `.env` file. Runtime secrets come from `.env.local` if it exists (`required: false`).
- The `db` default password is for local development only. Set `POSTGRES_PASSWORD` for any shared environment.
- Dev mode runs as the container `node` user. On Linux, if your host user is not uid 1000, bind-mounted file writes can fail; run Compose as a user with matching permissions or adjust the dev stage user.

### Health check

- Endpoint: `GET /api/health` -> `200` with `{ status: "ok", service, supabase, timestamp }`, `Cache-Control: no-store`.
- It reports only whether Supabase env values exist. It never returns secret values.
- Docker: `docker inspect --format '{{.State.Health.Status}}' <container>`.
- Smoke check: `curl -fsS http://127.0.0.1:3000/api/health`.
- A healthy response means the Node server is up. It does not check the database connection.

## 6. Deployment targets

### Vercel

1. Import the repository in Vercel. Framework preset: Next.js. Build command `npm run build`.
2. Set project environment variables for Production and Preview:
   `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` (server only, if used).
3. Set `NEXT_PUBLIC_SITE_URL` to the final custom domain, for example `https://smartbasket.example`.
4. Add the domain in Vercel, then add the DNS records at Cloudflare (see below).
5. Add `<app-url>/api/auth/callback` to the Supabase Auth redirect URLs.
6. Do not use `output: "standalone"` artifacts on Vercel; Vercel builds the app itself. The setting is harmless there.

Free-tier terms (checked December 2026):
- Vercel Hobby is for personal, non-commercial use only. Commercial use (payments, ads, affiliate income, paid client work) needs Pro or Enterprise. Check the current Vercel Terms of Service and Fair Use Guidelines before launch.
- Vercel may change or limit Hobby features at any time.

### Docker-compatible hosting

Works on any host that runs a container and routes HTTP to a port: a VPS with Docker, Fly.io, Railway, Render, Hetzner, AWS ECS, Azure Container Apps, Google Cloud Run, or Kubernetes.

1. Build and push the image to a registry (for example GitHub Container Registry).
2. Build with production `NEXT_PUBLIC_*` build args for that environment.
3. Run the container with runtime env vars (`--env-file` or host secret store), `PORT`, and the platform-assigned port.
4. Put a reverse proxy or load balancer in front (TLS, request limits, streaming without buffering). Next.js docs recommend a reverse proxy in front of a self-hosted server.
5. Set the health check path to `/api/health`.
6. For more than one instance: set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` to the same base64 key at build time, and use a shared cache handler if cached pages must stay consistent.
7. Roll out one instance at a time and keep the previous image for rollback.

Free-tier terms: each host has its own limits and commercial rules. Check the current pricing page and terms before launch. Do not assume a free tier allows commercial use.

### Supabase

1. Create a project (Free plan allows 2 active projects; free projects pause after 1 week of low activity; 500 MB database, 1 GB storage, 5 GB egress, 50,000 monthly active users).
2. Link locally: `npx --yes supabase link --project-ref <ref>`.
3. Push migrations: `npm run db:push`. Do not edit schema in the dashboard.
4. Add redirect URLs in Auth settings: `<app-url>/api/auth/callback`.
5. Assign the first `super_admin` role in the SQL editor (see `supabase/README.md`).
6. Keep `SUPABASE_SERVICE_ROLE_KEY` server-only.
7. Free plan has no automatic backups and pauses on inactivity. Upgrade to Pro (from $25/month) for production use if the terms or limits require it. Check current Supabase pricing and terms.

### Cloudflare DNS

1. Add the domain to Cloudflare and set the assigned nameservers at the registrar.
2. For Vercel: add the apex `A` record and `CNAME` records Vercel gives you, set to DNS only (grey cloud) unless using Vercel's own CDN setup. Vercel issues TLS certificates.
3. For a Docker host: add an `A`/`AAAA` record for the host IP. Use the orange-cloud proxy only when the origin supports the proxy rules and rate limits. Terminate TLS at Cloudflare or at the origin proxy.
4. Set SSL/TLS mode to Full (strict), enable Automatic HTTPS Rewrites.
5. Create a `CNAME` for `www` and a redirect rule to the apex if wanted.
6. Do not proxy mail records; keep MX, SPF, DKIM, and DMARC as DNS only.

Cloudflare's free DNS plan has no commercial-use restriction on DNS. Other Cloudflare products on free plans have their own terms. Check current Cloudflare terms before launch.

## 7. Release process

1. Merge to `main` after CI passes (lint, typecheck, tests, build, Docker build).
2. Build the release image or let Vercel build from the commit.
3. Set build-time public env values and runtime secrets for the target environment.
4. Deploy to staging first if available, then production. Approval is needed before a production deploy.
5. Push Supabase migrations before or with the release when the schema changes.
6. Smoke checks after deploy:
   - `GET /api/health` returns `200` with `status: "ok"`.
   - `/en` and `/ar` load with status `200`.
   - `/sitemap.xml` uses the public domain.
   - Admin login redirects or loads as expected.
   - One read-only admin API returns `401`/`403` when signed out, not `500`.

## 8. Rollback

- Trigger: health check fails, 5xx errors rise, or a smoke check fails.
- Steps for Docker: redeploy the previous image tag. For Vercel: promote the previous deployment.
- Steps for data: roll back only with an approved migration. Never run destructive SQL without a backup.
- Data impact: schema migrations may not be backward compatible. Keep migrations backward compatible for one release when possible.
- Supabase free plan has no automatic backups. Take a manual backup before risky migrations.

## 9. CI/CD

Workflow: `.github/workflows/ci.yml` runs on push to `main` and on pull requests.

| Stage | Command |
| --- | --- |
| Install | `npm ci` |
| Lint | `npm run lint` |
| Type check | `npm run typecheck` |
| Tests | `npm test` |
| Build | `npm run build` |
| Docker image build | `docker build --target runner -t smartbasket-uae:ci .` |

- CI uses Node.js 24 and npm cache. No secrets are needed. It does not deploy.
- HTTP and Playwright E2E tests are not in CI yet. They need a started server; run them locally with `npm run test:http` and `npm run test:e2e`.
- Add deployment jobs (Vercel CLI or registry push) only when the target host and secrets are approved.

## 10. Verification of this task

- `docker build --target runner -t smartbasket-uae:verify .` -> image built.
- Container started on port 3106; `GET /api/health` -> `200` with `status: "ok"`.
- Container user is non-root (`nextjs`, uid 1001).
- `docker compose config` -> valid; `docker compose --profile dev config` -> valid.
- Image size and build output recorded in the task entry in `docs/TASKS.md`.

## 11. Risks and open items

- APPROVAL REQUIRED: any production deploy, DNS change, or migration push.
- ASSUMPTION: Supabase stays the managed database provider; the optional Compose `db` service is not wired to the app.
- ASSUMPTION: single-instance Docker deployment. Multi-instance needs a shared Next.js cache handler and a fixed encryption key.
- Free-tier terms change. Re-check Vercel, Supabase, and Cloudflare terms before launch.
- `NEXT_PUBLIC_*` values are fixed at image build time. A rebuild is needed to change them.
- The Docker build downloads base images and npm packages from public registries. Pin base image digests for stricter reproducibility.
- No app-level rate limiter. Put rate limiting at the reverse proxy or hosting layer.
