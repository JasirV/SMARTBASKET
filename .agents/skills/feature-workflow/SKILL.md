---
name: feature-workflow
description: Run the 16-agent team workflow for a feature or change, from requirements through planning, design, implementation, review, testing, final approval, and report. Use for any non-trivial request that needs several roles, or when the user asks to run the team workflow. Includes a lightweight path for trivial changes.
---

# Feature workflow

Use this skill to move a request through the team in a controlled order.
The full workflow has 8 phases. A trivial change uses the lightweight path at the end.

The main agent is the root and the team manager. It plans the order, spawns the local agents in `.agents/` by agent id, checks each handoff, and reports to the user. `project-manager` owns the plan and `docs/TASKS.md`. Each of the 16 agents holds one duty and a write scope.

## Before you start

- Read `AGENTS.md`, `docs/WORKFLOW.md`, and `docs/TASKS.md`.
- Run the `project-onboarding` skill if `docs/PROJECT_CONTEXT.md` is missing or stale.
- Check that the project is in Build mode. Plan mode is read-only and cannot implement.
- Check that code subagents are offered. If they are not, or if spawning is refused, the main agent runs the phase with the role prompt from `.agents/<agent>.ts` and says that it did. Do not pretend an agent was spawned.

## The 8 phases

| Phase | Duty owner | Main output | Gate to pass |
| --- | --- | --- | --- |
| 1. Requirements | product-manager, business-analyst | `docs/PRD.md`, `docs/USER_STORIES.md`, `docs/BUSINESS_RULES.md` | Every story has testable acceptance criteria |
| 2. Planning | project-manager | `docs/TASKS.md` with tasks, owners, write scopes, locks, dependencies | Tasks are small, ordered, and conflict-free |
| 3. Design | product-designer, ui-ux-designer, system-architect, database-architect, api-architect | `docs/USER_JOURNEYS.md`, UI and design system docs, `docs/SYSTEM_DESIGN.md`, ADRs, schema, API spec | Design covers the requirements and has no open blockers |
| 4. Implementation | senior, junior, frontend, backend developers | Code, tests, updated docs | Checks run; junior work still needs senior review |
| 5. Review | senior-developer (for junior work), code-reviewer, security-engineer | Findings with severity and file references | No open CRITICAL or HIGH finding |
| 6. Testing | qa-engineer | `docs/TEST_PLAN.md`, test results, bug reports | Verdict PASS or PASS WITH RISKS; no failing test |
| 7. Final approval | project-manager | Task status update in `docs/TASKS.md` | Acceptance criteria and evidence recorded |
| 8. Report | project-manager | Completion report from the template | User can see what changed, what was checked, and what is open |

Use only the phases the change needs. A docs-only change can skip implementation and testing when there is no code to test. Say why you skip a phase.

## How to run a phase

1. Form a short brief: goal, context, files, write scope, constraints, acceptance criteria.
2. Spawn the lead agent with `spawn_agents` (agent id as `agent_type`) and a complete prompt.
   - Up to 6 agents per call, up to 20 live in one root run.
   - Spawn only what the next step needs. Spawn writers one file set at a time.
3. Read the returned handoff. Check the evidence, not only the summary.
4. Have `project-manager` update `docs/TASKS.md` with the task-management skill. If it cannot be spawned, the main agent updates the board itself and says so.
5. Move to the next phase only when the gate passes.

Spawn prompt templates are in `references/spawn-prompts.md`.

## File locks

- One writer per file at a time.
- Before you spawn a writer, check the file lock table in `docs/TASKS.md`.
- If two tasks need the same file, make them sequential or give the file to one owner.

## Gates and escalation

Stop and ask the user when a decision needs approval:
- a new dependency, paid service, or account,
- an architecture change or new infrastructure,
- a destructive database migration or data change,
- a production change, deploy, or commit/push,
- a scope change or conflicting requirement.

Report a blocked gate in `docs/TASKS.md` as BLOCKED with the exact blocker.

## Lightweight workflow (trivial changes)

Use this path only when the change is small and low-risk: a typo, a small doc fix, a one-file change with no new behavior, or a small style fix.

1. Main agent reads the target files and confirms the scope is trivial.
2. Make the change. Do not add related refactors.
3. Run the smallest useful check (lint, typecheck, or a focused test) when one exists.
4. Add or update a task row in `docs/TASKS.md` if the project is already tracking work.
5. Report what changed, what was checked, and what was not checked.

If the work grows beyond one small change, stop and switch to the full workflow.

## Example requests

- "Use the feature-workflow skill to add a user login page."
- "Run the full team workflow for T-004 and stop at the review gate."
- "Use the lightweight path for this README typo."
