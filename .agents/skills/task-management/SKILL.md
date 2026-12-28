---
name: task-management
description: Maintain docs/TASKS.md as the team board: create task rows, update statuses, record file locks and dependencies, and store verification evidence. Use when work starts, changes state, is blocked, or is checked before it is marked DONE.
---

# Task management

`docs/TASKS.md` is the team board and the source of truth for task state.
`project-manager` is the only agent writer of `docs/TASKS.md`. Other agents report a proposed status in their handoff, and `project-manager` applies it. If the main agent cannot spawn `project-manager`, the main agent updates the board itself and says so.

## Statuses

Use only these statuses:

| Status | Meaning | Leaves to |
| --- | --- | --- |
| BACKLOG | Idea or future work, not planned yet | READY, or dropped |
| READY | Planned, with owner, write scope, locks, and acceptance criteria | IN_PROGRESS |
| IN_PROGRESS | An agent is working on it | BLOCKED, REVIEW, TESTING |
| BLOCKED | Needs a decision, approval, or missing input | READY or IN_PROGRESS |
| REVIEW | Code or docs are ready for review | IN_PROGRESS (changes needed) or TESTING |
| TESTING | Reviewer passed it; QA is verifying | IN_PROGRESS (defect found) or DONE |
| DONE | Verified and accepted | Reopened only with a reason |

Rules:
- A task moves to REVIEW when the writer finishes. For junior-developer work, REVIEW means "needs senior-developer review" first.
- A task moves to DONE only when:
  - the acceptance criteria are met,
  - the required review passed,
  - tests or checks passed, or the task records why no check can run,
  - the exact command and result are written in `docs/TASKS.md`.
- Never mark a task DONE to make the board look complete. Use BLOCKED or REVIEW and say why.

## Task IDs

- Use `T-001`, `T-002`, and so on. Do not reuse an ID.
- Keep IDs stable when a task changes.

## Updating the board

1. Read `docs/TASKS.md` and the incoming handoff.
2. Create or update the task row in the task table:
   - ID, title, owner, status, write scope, locked files, depends on.
3. Update the file lock table:
   - add a lock when a task starts writing,
   - remove the lock when the task reaches REVIEW, BLOCKED, or DONE.
4. Update the dependency graph when tasks are added or removed.
5. Add or update the task detail block for tasks that are IN_PROGRESS, BLOCKED, or need evidence:
   - goal, acceptance criteria, verification evidence, findings, open questions.
6. Keep the board small. Do not keep removed or dropped work as if it were active.

## Handoff to board mapping

Take these fields from the agent handoff:
- Task ID -> the task row.
- Proposed status -> your decision; accept it only if the evidence fits the status rules.
- Files changed -> check against the write scope. Report out-of-scope edits as a blocker.
- Verification -> record the exact command and result.
- Findings, risks, and blockers -> record in the task detail block.
- Assumptions and open questions -> keep visible in the task detail block.

## Commitments

- Do not edit product code while updating the board.
- Do not delete old tasks without a reason. Move dropped tasks to a short "Dropped" note with the reason when the user agrees.
- Keep the board readable for the user: one row per task, short notes, links to docs.
