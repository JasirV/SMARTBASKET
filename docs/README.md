# Docs index

This folder holds the team process docs, the task board, and the document templates.
Owner docs are created from templates when the project starts. Do not create empty product docs before there is something to say.

## Process docs (exist now)

| File | Purpose | Owner |
| --- | --- | --- |
| `docs/README.md` | This index | Team |
| `docs/WORKFLOW.md` | 8-phase workflow, delegation, gates, handoff rules | project-manager |
| `docs/TASKS.md` | Task board, file locks, verification evidence | project-manager |
| `docs/DATABASE.md` | Database tables, relationships, RLS rules, and active offer rule | database-architect |
| `docs/SECURITY.md` | Auth, RBAC roles, protected routes, RLS, guard triggers, audit log, limits | security-engineer |
| `docs/INGESTION.md` | Authorized data import pipeline, columns, connectors, OCR, sample run | backend-developer |
| `docs/TEST_PLAN.md` | Test scope, cases, check results, defects, verdict | qa-engineer |
| `docs/DEPLOYMENT.md` | Docker, Compose, Vercel, Docker hosting, Supabase, Cloudflare DNS, CI/CD | devops-engineer |
| `docs/PRODUCTION_AUDIT.md` | Final production audit: architecture, features, tests, security findings, readiness | main agent |

## Owner docs

Each doc has one writer. Other agents send drafts or notes in their handoff.

| Doc | Owner | Template in `docs/templates/` | When to create |
| --- | --- | --- | --- |
| `docs/PRD.md` | product-manager | `PRD_TEMPLATE.md` | Project or major feature start |
| `docs/PRODUCT_ROADMAP.md` | product-manager | `PRODUCT_ROADMAP_TEMPLATE.md` | After the PRD has a scope |
| `docs/USER_STORIES.md` | product-manager | `USER_STORIES_TEMPLATE.md` | Requirements phase |
| `docs/BUSINESS_RULES.md` | business-analyst | `BUSINESS_RULES_TEMPLATE.md` | Requirements phase |
| `docs/USER_JOURNEYS.md` | product-designer | `USER_JOURNEYS_TEMPLATE.md` | Design phase |
| `docs/UI_UX_GUIDELINES.md` | ui-ux-designer | `UI_UX_GUIDELINES_TEMPLATE.md` | Design phase |
| `docs/DESIGN_SYSTEM.md` | ui-ux-designer | `DESIGN_SYSTEM_TEMPLATE.md` | Design phase |
| `docs/SYSTEM_DESIGN.md` | system-architect | `SYSTEM_DESIGN_TEMPLATE.md` | Design phase |
| `docs/ARCHITECTURE_DECISIONS.md` | system-architect | `ADR_TEMPLATE.md` | With each hard-to-reverse decision |
| `docs/DATABASE_SCHEMA.md` | database-architect | `DATABASE_SCHEMA_TEMPLATE.md` | When data is stored |
| `docs/API_SPEC.md` | api-architect | `API_SPEC_TEMPLATE.md` | When there is an API |
| `docs/TEST_PLAN.md` | qa-engineer | `TEST_PLAN_TEMPLATE.md` | Testing phase or project start |
| `docs/DEPLOYMENT.md` | devops-engineer | `DEPLOYMENT_TEMPLATE.md` | When build or release setup starts |
| `docs/PROJECT_CONTEXT.md` | project-manager | Created by `project-onboarding` skill | First onboarding run |
| `docs/TASKS.md` | project-manager | Exists now | Always |

`docs/templates/COMPLETION_REPORT_TEMPLATE.md` is used for the final report at the end of a feature or release. It is not a long-lived doc.

## Rules

- Copy a template to its target path, then remove the guide lines and fill the real content.
- Keep docs short and current. Update a doc in the same task that changes the behavior it describes.
- Do not edit a doc owned by another agent. Send changes in your handoff.
- Never write secrets, tokens, or real personal data into docs.
- Mark guesses as `ASSUMPTION: ...`.
- Use simple, short sentences.

## Templates

| Template | Use for |
| --- | --- |
| `PRD_TEMPLATE.md` | Product requirements: problem, users, goals, MVP scope, metrics |
| `PRODUCT_ROADMAP_TEMPLATE.md` | Phases and priorities |
| `USER_STORIES_TEMPLATE.md` | User stories with acceptance criteria |
| `BUSINESS_RULES_TEMPLATE.md` | Numbered rules, validations, edge cases |
| `USER_JOURNEYS_TEMPLATE.md` | Personas, journey steps, failure paths |
| `UI_UX_GUIDELINES_TEMPLATE.md` | Layout, interaction, accessibility, responsive rules |
| `DESIGN_SYSTEM_TEMPLATE.md` | Design tokens and component states |
| `SYSTEM_DESIGN_TEMPLATE.md` | Components, data flow, risks, decisions |
| `ADR_TEMPLATE.md` | One architecture decision record |
| `DATABASE_SCHEMA_TEMPLATE.md` | Entities, relationships, indexes, migrations |
| `API_SPEC_TEMPLATE.md` | Endpoints, auth, inputs, outputs, errors |
| `TEST_PLAN_TEMPLATE.md` | Test scope, cases, results, verdict |
| `DEPLOYMENT_TEMPLATE.md` | Environments, build, release, rollback, secrets |
| `COMPLETION_REPORT_TEMPLATE.md` | Final task or feature report |
