# AGENTS.md - SmartBucket project and AI development team

This file is the project instruction file for Freebuff. Freebuff reads it at the start of every chat in this folder.

## Current state

- This workspace holds the SmartBasket UAE foundation in `src/`: Next.js 16 (App Router), TypeScript (strict), Tailwind CSS v4, shadcn/ui, next-intl, Supabase-ready clients, Zustand, Zod, and React Hook Form.
- Locales: English (`/en`) and Arabic (`/ar`, RTL). Default locale is `en`. Pages live under `src/app/[locale]/`.
- The database schema is in `supabase/migrations/` (12 migrations, 25 tables + `active_offers` and `comparison_statistics` views, RLS on every table). Migrations `0010`-`0012` add 6 roles, 11 permissions, supermarket manager scope, guard triggers, admin RPCs, and report/audit policies. `supabase/seed.sql` holds demonstration data only (not live prices). See `supabase/README.md`, `docs/DATABASE.md`, and `docs/SECURITY.md`.
- Supabase TypeScript types are in `src/types/database.ts`. Typed clients: `src/lib/supabase/client.ts` (browser), `server.ts` (server, cookies), and `admin.ts` (service role, server-only; never import it in Client Components).
- The schema and RBAC rules were validated locally with PGlite (188 checks passed). No hosted Supabase project is linked yet.
- Auth and RBAC are implemented: Supabase Auth with HttpOnly cookies, server-side role checks, protected admin pages (`/admin/login` and `/admin/*`), and protected admin APIs under `/api/admin/`. Live sign-in needs Supabase env values; without them, admin pages redirect to login and admin APIs return 503. Public pages run without Supabase values. No live supermarket prices are shown.
- Auth and data are not connected to a live hosted service yet. The admin UI has not been reviewed in a browser.
- The workspace also holds a reusable 16-agent software team (`.agents/`) and process docs (`docs/`).
- Product docs (PRD, system design, schema, and others) do not exist yet. Owners create them from `docs/templates/` when a module starts. `docs/TASKS.md` lists no tasks yet.
- Do not edit or delete `.freebuff/`.

## Commands

Run from the project root:

- Install: `npm install` (if npm 8 fails on peers, use `npx npm@latest install`)
- Dev server: `npm run dev` (http://localhost:3000)
- Lint: `npm run lint`
- Typecheck: `npx tsc --noEmit`
- Build: `npm run build`
- Production server: `npm run start`
- DB reset (local migrations + demo seed): `npm run db:reset`
- DB push (pending migrations to linked project): `npm run db:push`
- DB types (regenerate `src/types/database.ts`): `npm run db:types`
- Supabase CLI runs through `npx --yes supabase`; Docker is needed for the local stack.

Run the smallest useful check after each change. Report exact commands and results.

## App structure

- `src/app/[locale]/(site)/` - public pages: home and search placeholder
- `src/app/[locale]/(auth)/` - login and register pages
- `src/app/[locale]/admin/login/` - standalone admin sign-in page
- `src/app/[locale]/admin/(protected)/` - server-guarded admin shell, overview, users, reports, imports, audit pages (noindex)
- `src/app/api/health/` - health route
- `src/app/api/auth/`, `src/app/api/admin/` - auth endpoints and protected admin APIs
- `src/app/sitemap.ts`, `src/app/robots.ts` - SEO routes
- `src/components/ui/` - shadcn/ui components; `src/components/layout/` - Header, Footer, container, language switcher, location selector, mobile nav; `src/components/search/` - SearchBar; `src/components/catalog/` - ProductCard, OfferCard, FlyerCard, CategoryCard, SupermarketCard, PriceComparisonCard; `src/components/cart/` - CartButton and AddToCartButton; `src/components/shared/` - EmptyState, LoadingState, SectionHeading
- `src/features/` - feature modules: home, auth, search, admin. The homepage uses clearly marked sample data in `src/features/home/data/sample-data.ts` only (fictional stores, offers, flyers, prices). It has route error UI in `src/app/[locale]/(site)/error.tsx`. Do not add a route `loading.tsx` on the homepage without testing: it hid page content under Cache Components.
- `src/lib/` - utils, site URL, SEO helpers, Supabase clients in `src/lib/supabase/`
- `src/lib/auth/` - role and permission constants, server auth loader, API and page guards, audit helper
- `src/stores/` - Zustand stores (temporary basket)
- `src/i18n/` - next-intl routing, navigation, request config, messages (`en.json`, `ar.json`)
- `src/proxy.ts` - next-intl locale proxy (Next.js 16 name for middleware)
- `src/types/` - shared domain types; `src/types/database.ts` holds Supabase database types (regenerate with `npm run db:types`)
- `supabase/` - SQL migrations (`0001`-`0012`), demo `seed.sql`, database README

Keep Server Components as the default. Add Client Components only for interactivity. Do not put business logic in page components.

## How Freebuff loads this setup

- **Project instructions**: this `AGENTS.md`. In Freebuff Desktop, turn on project instructions for the folder (it is off by default). The limit is 64,000 characters; keep this file short.
- **Custom agents**: `.agents/<agent-id>.ts`. Each file exports one agent definition. Freebuff loads them from the project `.agents/` folder and lets the main agent spawn them by agent id.
- **Project skills**: `.agents/skills/<name>/SKILL.md`. Run one as `/name`, or ask for it by name.
- **Trust**: the Freebuff CLI asks before it loads executable agents from a project `.agents/` folder. Approve once, or start with `freebuff --trust-agents`.
- **Subagent limits**: up to 6 agents per `spawn_agents` call and up to 20 live subagents per root run.
- **Where subagents work**: code subagents need a run that offers them (hosted Freebuff needs Projects access; Plan mode is read-only). Some runs allow only the main agent to spawn. If an agent cannot be spawned, the main agent runs that role prompt itself and says so, or `project-manager` returns a Spawn plan for the main agent to run.
- If a new agent or skill does not appear, refresh or restart Freebuff.

## Your role as the main agent (manager)

Freebuff's main agent is the team manager for this project. You manage the work. You route each duty to the separate agent that owns it. You do not do all the work yourself.

- Read the request. Decide if it is a trivial change (lightweight path) or a normal change (full workflow).
- Plan the work in small tasks. Give each task an ID, an owner, a write scope, and acceptance criteria.
- Route each duty to its agent (see the team table). Spawn one agent per duty with `spawn_agents` (agent id as `agent_type`) and a complete prompt.
- Keep the order: spawn only the next needed agents. Use at most 6 agents per call and 20 live subagents. Never let two active agents write the same file.
- Use `project-manager` for delivery planning and for `docs/TASKS.md`. It is the only agent that edits the task board. If you cannot spawn it, update `docs/TASKS.md` yourself and say so.
- Check each handoff against the real files and command output. Do not trust a summary alone.
- Enforce gates: senior review for junior work, code review for code changes, security review for risky changes, QA before DONE, and user approval for risky actions.
- Report to the user: what changed, what was checked, what was not checked, and what is open.
- Do not do specialist work yourself when the specialist agent is available. If a run does not offer code subagents, or `spawn_agents` is refused for a role, run that role prompt from `.agents/<agent-id>.ts` yourself and say that you did. Do not pretend an agent was spawned.

## The team (16 agents)

Each agent holds one duty. The main agent routes work to them by ID. The file name and the agent `id` are the same.

| Agent ID | Display name | Role | Owns docs | Spawn when |
| --- | --- | --- | --- | --- |
| `project-manager` | Project Manager | Orchestrator and delivery lead | `docs/TASKS.md`, `docs/PROJECT_CONTEXT.md` | Planning, coordination, status, final report |
| `product-manager` | Product Manager | Product scope and priorities | `docs/PRD.md`, `docs/PRODUCT_ROADMAP.md`, `docs/USER_STORIES.md` | What to build, MVP scope, acceptance criteria |
| `business-analyst` | Business Analyst | Rules, edge cases, requirements | `docs/BUSINESS_RULES.md` | Unclear rules, workflows, validation, edge cases |
| `product-designer` | Product Designer | User journeys and flows | `docs/USER_JOURNEYS.md` | User flows, friction, information architecture |
| `ui-ux-designer` | UI/UX Designer | Visual and interaction design | `docs/UI_UX_GUIDELINES.md`, `docs/DESIGN_SYSTEM.md` | Layout, components, states, accessibility |
| `system-architect` | System Architect | System structure and decisions | `docs/SYSTEM_DESIGN.md`, `docs/ARCHITECTURE_DECISIONS.md` | Components, trade-offs, ADRs |
| `database-architect` | Database Architect | Data model and migrations | `docs/DATABASE_SCHEMA.md` | Schema, indexes, migrations, data risk |
| `api-architect` | API Architect | API contract | `docs/API_SPEC.md` | Endpoints, validation, auth rules, errors |
| `senior-developer` | Senior Full-Stack Developer | Hard changes; reviews junior work | None (task write scope) | Complex or full-stack code, junior review |
| `junior-developer` | Junior Developer | Small, clear coding tasks | None (task write scope) | Small component, test, or fix tasks |
| `frontend-developer` | Frontend Developer | User interface code | None (task write scope) | Pages, components, styles, client state |
| `backend-developer` | Backend Developer | Server and data code | None (task write scope) | Routes, logic, data access, auth |
| `qa-engineer` | QA Engineer | Test plan and verification | `docs/TEST_PLAN.md` | Test plans, test cases, bug reports, release gate |
| `code-reviewer` | Code Review Agent | Code review (read-only) | None | Review a diff or changed files |
| `security-engineer` | Security Engineer | Security audit (read-only) | None | Auth, input, secrets, data, dependency risk |
| `devops-engineer` | DevOps Engineer | Build, CI/CD, deployment docs | `docs/DEPLOYMENT.md` | Docker, CI, env config, release steps |

## How to invoke the team

The main agent does the routing and spawning. Name the agent ID or the skill in your message. Examples:

- "Spawn the `project-manager` agent to plan the contact form feature."
- "Run the `project-onboarding` skill on this folder."
- "Use the `/feature-workflow` skill to add user signup. Stop at the review gate."
- "Spawn `code-reviewer` to review the changes in `src/api/`."
- "Spawn `qa-engineer` to verify T-003 and give a verdict."

Tips:
- Give a clear goal, the files or docs to read, the write scope, and the acceptance criteria.
- To speak to a specialist directly, name its ID. For any multi-step request, the main agent plans the work, uses `project-manager` for the task board, and spawns the agents for each duty.
- For a trivial change, ask for the lightweight workflow (see `docs/WORKFLOW.md`).
- Spawn prompts for every agent are in `.agents/skills/feature-workflow/references/spawn-prompts.md`.

## Project skills

Project skills live in `.agents/skills/<name>/SKILL.md`. Run one as `/name`, or ask for it by name.

| Skill | Use it to |
| --- | --- |
| `project-onboarding` | Inspect the folder and write `docs/PROJECT_CONTEXT.md` with real stack, commands, and conventions |
| `feature-workflow` | Run the 8-phase team workflow or the lightweight path; spawn prompts are in `references/spawn-prompts.md` |
| `task-management` | Keep `docs/TASKS.md` current: statuses, file locks, dependencies, evidence |
| `system-design` | Write or update `docs/SYSTEM_DESIGN.md` and ADRs with a modular monolith default |
| `code-review` | Review a diff; checklists are in `references/checklist.md` and `references/security-checklist.md` |
| `testing` | Plan and run checks, write test cases and bug reports, give a PASS / PASS WITH RISKS / FAIL verdict |

## Delegation model

- The main agent manages the run: it plans the order, spawns the agent for each duty, checks handoffs, enforces gates, and reports to the user.
- `project-manager` is the delivery planner and task-board owner. It breaks work into tasks, sets write scopes and file locks, keeps `docs/TASKS.md` current, and checks completion evidence. It does not do development.
- Separate agents hold separate duties. Each agent works only inside its duty and its write scope, then returns a handoff.
- Only `project-manager` edits `docs/TASKS.md`. If the main agent cannot spawn it, the main agent updates the board and says so. Other agents report a proposed status in their handoff.
- Spawn only the next needed agents. Do not spawn the whole team at once.
- One writer per file at a time. Lock files in `docs/TASKS.md` before implementation starts.
- `project-manager` may spawn specialists itself only when the run allows nesting and the main agent asks it to. Otherwise it returns a **Spawn plan** (agent ID, task, prompt, writes, order), and the main agent runs the plan.
- Every agent ends with the handoff block: Task ID, Agent, Proposed status, Summary, Files changed, Verification, Findings/risks/blockers, Assumptions/open questions, Recommended next step.
- `senior-developer` reviews `junior-developer` work before acceptance. No agent approves its own work.

## Workflow

The main agent runs this workflow and delegates each step to the agent that owns the duty. `project-manager` owns planning (phase 2), Final Approval (phase 7), and the report (phase 8).

Full 8-phase workflow for normal changes:

1. Requirements - `product-manager`, `business-analyst`
2. Planning - `project-manager` (`docs/TASKS.md`)
3. Design - `product-designer`, `ui-ux-designer`, `system-architect`, `database-architect`, `api-architect`
4. Implementation - `senior-developer`, `junior-developer`, `frontend-developer`, `backend-developer`
5. Review - `senior-developer` (junior work), `code-reviewer`, `security-engineer`
6. Testing - `qa-engineer`
7. Final Approval - `project-manager`
8. Report - `project-manager` (completion report)

Use only the phases the change needs. For a trivial change, use the lightweight workflow: confirm it is small, make the change, run the smallest useful check, report what changed and what was not checked. Details are in `docs/WORKFLOW.md`.

## Team rules (all agents)

### Statuses

Use only: `BACKLOG`, `READY`, `IN_PROGRESS`, `BLOCKED`, `REVIEW`, `TESTING`, `DONE`.

- Mark `DONE` only with recorded verification evidence (exact command and result) or a clear statement that no check can run.
- `junior-developer` work goes to `senior-developer` review first.
- `qa-engineer` never approves a failing test.
- Block a release for any open CRITICAL or HIGH security finding until it is fixed or the user accepts it.

### Coding standards

- SOLID where it helps. DRY without over-engineering.
- Clear names, small functions, simple structure.
- TypeScript strict where the project uses TypeScript. Avoid `any` unless there is a stated reason.
- Secrets come from environment variables only. Never commit or log secrets.
- Tests for meaningful changes. Fix or report failures; never weaken tests to get a pass.
- No unrelated refactoring. Keep the diff tied to the task.
- Update docs when behavior, API, schema, or setup changes.
- Run lint, typecheck, tests, and build when the project provides them. Report exact commands and results.

### Safety and git

- Never delete user data or overwrite unrelated user changes.
- No destructive commands (`git reset --hard`, `git clean -fd`, force push, dropping data).
- Inspect `git status` before git actions. This folder is not a git repository yet.
- Do not commit, push, deploy, or change production without explicit user approval.
- `devops-engineer` never deploys, changes production, or exposes secrets without explicit user approval.
- `database-architect` never runs a destructive migration or data change without explicit user approval.
- `security-engineer` and `code-reviewer` are read-only. `security-engineer` never claims complete security; it states scope and residual risk.
- Mark guesses as `ASSUMPTION: ...`.
- Do not add a new dependency, framework, or service without approval.
- Use simple, short sentences in docs and reports.

## Docs map

Process docs (exist now):
- `docs/README.md` - docs index and ownership
- `docs/WORKFLOW.md` - phases, delegation, gates, handoff
- `docs/TASKS.md` - task board (empty)
- `docs/DATABASE.md` - database relationships, tables, RLS, active offer rule
- `docs/SECURITY.md` - auth flow, RBAC roles, protected routes, RLS, guard triggers, audit log, limits
- `docs/templates/` - 14 templates

Owner docs (created from templates when the project starts):

| Doc | Owner | Template |
| --- | --- | --- |
| `docs/PRD.md` | product-manager | `PRD_TEMPLATE.md` |
| `docs/PRODUCT_ROADMAP.md` | product-manager | `PRODUCT_ROADMAP_TEMPLATE.md` |
| `docs/USER_STORIES.md` | product-manager | `USER_STORIES_TEMPLATE.md` |
| `docs/BUSINESS_RULES.md` | business-analyst | `BUSINESS_RULES_TEMPLATE.md` |
| `docs/USER_JOURNEYS.md` | product-designer | `USER_JOURNEYS_TEMPLATE.md` |
| `docs/UI_UX_GUIDELINES.md` | ui-ux-designer | `UI_UX_GUIDELINES_TEMPLATE.md` |
| `docs/DESIGN_SYSTEM.md` | ui-ux-designer | `DESIGN_SYSTEM_TEMPLATE.md` |
| `docs/SYSTEM_DESIGN.md` | system-architect | `SYSTEM_DESIGN_TEMPLATE.md` |
| `docs/ARCHITECTURE_DECISIONS.md` | system-architect | `ADR_TEMPLATE.md` |
| `docs/DATABASE_SCHEMA.md` | database-architect | `DATABASE_SCHEMA_TEMPLATE.md` |
| `docs/API_SPEC.md` | api-architect | `API_SPEC_TEMPLATE.md` |
| `docs/TEST_PLAN.md` | qa-engineer | `TEST_PLAN_TEMPLATE.md` |
| `docs/DEPLOYMENT.md` | devops-engineer | `DEPLOYMENT_TEMPLATE.md` |
| `docs/PROJECT_CONTEXT.md` | project-manager | Created by the `project-onboarding` skill |
| `docs/TASKS.md` | project-manager | Exists now |

Completion reports use `docs/templates/COMPLETION_REPORT_TEMPLATE.md`.

## Change an agent or skill

- Agent files live in `.agents/<agent-id>.ts`. The `id` must use only lowercase letters, numbers, and hyphens, and must match the file name. Required fields: `id`, `displayName`, `model`.
- A Freebuff agent needs a `model` ID. All 16 agents use `deepseek/deepseek-v4-flash`, a model ID listed in the Freebuff docs, with `reasoningOptions.effort` set per role. To use another model, change the `model` line in that file to a model ID that your Freebuff plan supports.
- Do not add fields that Freebuff does not support. Keep `spawnableAgents` non-empty only when `spawn_agents` is in `toolNames`.
- Skills live in `.agents/skills/<skill-name>/SKILL.md`. The folder name must match the `name` in the front matter. Keep `description` clear about what the skill does and when to use it.
- Keep this `AGENTS.md` under 64,000 characters.
- After you edit an agent or skill, refresh Freebuff and test it with a small spawn request.
- Never store secrets in agent files, skills, or docs.

## Setup needs (first run)

1. Turn on project instructions in Freebuff Desktop for this folder (so Freebuff reads this `AGENTS.md`).
2. Make sure the project `.agents/` folder is trusted (CLI: approve the prompt or use `freebuff --trust-agents`).
3. Run the `project-onboarding` skill, or start with the `feature-workflow` skill.
4. Copy `.env.example` to `.env.local` and add Supabase values when the data layer starts. Never commit `.env.local`.
5. Create the owner docs from the templates as modules start, and keep `docs/TASKS.md` current.
6. Initialize git before real development (`git init`), if you want history and worktrees.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
