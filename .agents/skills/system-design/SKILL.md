---
name: system-design
description: Produce or update docs/SYSTEM_DESIGN.md and docs/ARCHITECTURE_DECISIONS.md for a feature or change: components, data flow, trade-offs, security, performance, and ADRs. Use before implementation when the change touches several parts, data, APIs, or infrastructure, or when an architecture decision must be recorded.
---

# System design

Use this skill to create a design that developers can build and testers can verify.
Keep it as small as the requirements allow.

## Inputs

- The request and acceptance criteria.
- `docs/PRD.md`, `docs/USER_STORIES.md`, `docs/BUSINESS_RULES.md` when they exist.
- `docs/PROJECT_CONTEXT.md` and the existing code or design docs.
- `docs/ARCHITECTURE_DECISIONS.md` for decisions already made.

## Steps

1. Restate the requirement in one short paragraph.
   - List the quality attributes that matter here: security, performance, reliability, cost, simplicity.

2. Sketch the shape.
   - List the parts: UI, API or server, data store, jobs, external services.
   - Use a Mermaid flowchart for components and a Mermaid sequence diagram for a key flow.

3. Choose the simplest option.
   - Default to a modular monolith with clear module boundaries.
   - Do not add microservices, queues, caches, search engines, or extra infrastructure unless a requirement needs it. When you add one, write the reason and the simpler option you rejected.

4. Define the contracts between parts.
   - Module responsibilities and boundaries.
   - Data ownership per module.
   - Request and response shapes (details go in `docs/API_SPEC.md`).
   - Error handling shape and logging rules.

5. Check the risks.
   - Security: auth, authorization, input trust boundaries, secrets.
   - Performance: expected data size, slow paths, pagination, indexes.
   - Reliability: failure modes, retries, timeouts, idempotency.
   - Compatibility: what changes for existing users or data.

6. Record decisions.
   - Write an ADR in `docs/ARCHITECTURE_DECISIONS.md` for each choice that is hard to reverse: framework, data store, auth model, hosting shape, module boundaries, third-party service.
   - Use the format: context, options, decision, consequences.

7. Write the output.
   - Update `docs/SYSTEM_DESIGN.md` from `docs/templates/SYSTEM_DESIGN_TEMPLATE.md`.
   - Update `docs/ARCHITECTURE_DECISIONS.md`.
   - Keep it short. Link to the schema and API docs instead of repeating them.

8. Hand off.
   - List the implementation tasks: which module, which files, which owner.
   - List open questions and assumptions.

## Lightweight path

For a small change inside one module, skip the full document. Add:
- a short design note in the task detail block in `docs/TASKS.md`, or
- a few lines in `docs/SYSTEM_DESIGN.md`.

Write an ADR only if the change sets a precedent or affects a hard-to-reverse choice.

## Boundaries

- The `system-architect` agent owns the design docs. The main agent may run this skill when no agent is spawned; say that it did.
- Design does not write application code.
- Mark guesses as `ASSUMPTION: ...`.
