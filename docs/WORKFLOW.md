# Team workflow

This doc explains how the 16-agent team works together in Freebuff: phases, delegation, gates, statuses, and handoffs.

## 1. Roles and owns

- The **main agent** (Freebuff root) manages the work. It receives the user request, plans the order, spawns the right agent for each duty, checks handoffs, enforces gates, and reports to the user. It can run project skills from `.agents/skills/`, edit files, and run commands.
- The **project-manager** is the delivery planner and task-board owner. It breaks work into tasks, sets write scopes and file locks, keeps `docs/TASKS.md` current, and checks completion evidence. It does not do development.
- **Specialists** hold separate duties. Each one works in its role and write scope and returns a handoff.
- Only `project-manager` writes `docs/TASKS.md`. If the main agent cannot spawn it, the main agent edits the board and says so. Only the owner writes a doc in the docs map (see `AGENTS.md`).
- The main agent runs the spawns. `project-manager` may also spawn specialists when the run allows nesting. Other agents hand work back to the main agent for routing.

### Spawning limits and fallback

- Up to 6 agents per `spawn_agents` call. Up to 20 live subagents per root run.
- Code subagents must be offered by the run. Hosted Freebuff needs Projects access; Plan mode is read-only and cannot implement.
- Some runs allow only the main agent to spawn (root-only spawning). In that case `project-manager` returns a **Spawn plan** instead of doing specialist work, and the main agent runs the plan.
- The main agent does not do specialist work when the role agent is available.
- If a role cannot be spawned at all, the main agent runs that role prompt from `.agents/<agent-id>.ts` itself and says that it did. Do not pretend an agent was spawned.
- If a local agent does not load: check that the file exports a default object with `id` and `model`, check the agent ID, refresh Freebuff, and trust the project `.agents/` folder in the CLI.

## 2. The 8 phases

| # | Phase | Lead agents | Output | Gate |
| --- | --- | --- | --- | --- |
| 1 | Requirements | product-manager, business-analyst, product-designer | PRD, user stories, business rules, user journeys | Every story has testable acceptance criteria |
| 2 | Planning | project-manager | `docs/TASKS.md`: tasks, owners, write scopes, locks, dependencies | Tasks are small, ordered, and do not share active writers |
| 3 | Design | system-architect, database-architect, api-architect, ui-ux-designer | System design, ADRs, schema, API spec, UI docs | Design covers the requirements; no open blocker |
| 4 | Implementation | senior, junior, frontend, backend developers | Code, tests, updated docs | Checks run; junior work still needs senior review |
| 5 | Review | senior-developer (junior work), code-reviewer, security-engineer | Findings with severity and file references | No open CRITICAL or HIGH finding |
| 6 | Testing | qa-engineer | `docs/TEST_PLAN.md`, test results, bug reports | Verdict PASS or PASS WITH RISKS; no failing test |
| 7 | Final Approval | project-manager | Updated `docs/TASKS.md` with evidence | Acceptance criteria met and recorded |
| 8 | Report | project-manager | Completion report | The user sees changes, checks, and open items |

Use only the phases that the change needs. Say why you skip a phase. A docs-only change can skip implementation and testing when there is no runnable code to check.

## 3. Lightweight workflow (trivial changes)

Use this only when the change is small and low-risk: a typo, a small doc fix, a one-file change with no new behavior, or a small style fix.

1. The main agent reads the target files and confirms the scope is trivial.
2. Make the change. No related refactors.
3. Run the smallest useful check (lint, typecheck, or one focused test) when one exists.
4. Add or update a task row if the board is in use.
5. Report what changed, what was checked, and what was not checked.

If the work grows, stop and switch to the full workflow.

## 4. Delegation protocol

1. **Brief**: The manager writes a prompt with Task ID, goal, context, files to read, write scope, constraints, acceptance criteria, and the handoff format.
2. **Spawn**: Use `spawn_agents` with `agent_type` set to the agent ID. Spawn only the next needed agents. Never spawn two writers for the same file.
3. **Work**: The agent reads `AGENTS.md`, `docs/WORKFLOW.md`, `docs/TASKS.md`, and its task files. It edits only its write scope.
4. **Handoff**: The agent returns the fixed handoff block and calls `end_turn`.
5. **Check**: The manager checks the evidence, not only the summary. It updates `docs/TASKS.md` and starts the next step or gate.

### Handoff format

```
Task ID: <T-xxx or none>
Agent: <agent id>
Proposed status: <BACKLOG | READY | IN_PROGRESS | BLOCKED | REVIEW | TESTING | DONE>
Summary: <short result>
Files changed: <paths or none>
Verification: <command -> result, or not run: reason>
Findings, risks, and blockers: <list or none>
Assumptions and open questions: <list or none>
Recommended next step: <one line>
```

### Spawn plan format (when the manager cannot spawn)

```
Spawn plan:
1. agent_type: <agent-id> | task: <one-line goal> | writes: <files or none> | after: <step or none>
   prompt: <full prompt for that agent>
2. ...
```

The main agent runs the steps in order and gives each result back to `project-manager`, or updates the board itself and reports to the user.

## 5. Task statuses and transitions

| Status | Meaning | Next |
| --- | --- | --- |
| BACKLOG | Idea or future work | READY, dropped |
| READY | Planned with owner, scope, locks, acceptance criteria | IN_PROGRESS |
| IN_PROGRESS | Being worked on | BLOCKED, REVIEW, TESTING |
| BLOCKED | Needs a decision, approval, or input | READY, IN_PROGRESS |
| REVIEW | Ready for review | IN_PROGRESS (changes), TESTING |
| TESTING | QA is verifying | IN_PROGRESS (defect), DONE |
| DONE | Verified and accepted | Reopened with a reason |

Rules:
- Writer finishes -> REVIEW. Junior work -> REVIEW by `senior-developer` first.
- Reviewer passes -> TESTING.
- QA passes -> DONE. QA fails -> IN_PROGRESS with a bug report.
- DONE needs recorded evidence: exact command and result, or a clear "not run: reason".
- Never mark work DONE to make the board look complete.

## 6. File locks

- One writer per file at a time.
- Lock table in `docs/TASKS.md` lists the task and the files it writes.
- Add the lock when a task moves to IN_PROGRESS. Remove it when the task moves to REVIEW, BLOCKED, or DONE.
- Two tasks that need the same file must run one after the other.
- Read-only agents (`code-reviewer`, `security-engineer`) take no locks.

## 7. Gates and approvals

| Gate | Who checks | Pass condition |
| --- | --- | --- |
| Requirements | project-manager | Stories have testable acceptance criteria |
| Planning | project-manager | Tasks small, ordered, no shared active writer |
| Design | system-architect + project-manager | Requirements covered; decisions recorded |
| Implementation | task owner | Checks run; scope respected |
| Junior review | senior-developer | Verdict approved, no CRITICAL or HIGH finding |
| Code review | code-reviewer | APPROVED or APPROVED WITH NOTES; checks pass |
| Security | security-engineer | No open CRITICAL or HIGH finding, or user accepts the risk |
| Testing | qa-engineer | PASS or PASS WITH RISKS; no failing test |
| Final Approval | project-manager | Evidence recorded; docs updated |
| Release / deploy | user | Explicit user approval |

Stop and ask the user for: a new dependency or paid service, an architecture change, an infrastructure change, a destructive migration or data change, a production change, a commit/push/deploy, a scope change, or conflicting requirements.

## 8. Definition of done

A task is DONE when:

- all acceptance criteria are met,
- required reviews passed,
- lint, typecheck, tests, and build ran and passed when the project has them, or the task states why a check cannot run,
- any security CRITICAL or HIGH finding is fixed or accepted by the user,
- docs are updated in the same task,
- `docs/TASKS.md` records the exact evidence and the files changed,
- no unrelated edits or new unapproved dependencies exist.

## 9. Reporting to the user

Use `docs/templates/COMPLETION_REPORT_TEMPLATE.md`. The report must state:
- what changed, with file paths,
- what was checked, with exact commands and results,
- what was not checked and why,
- open risks, assumptions, and next steps.
