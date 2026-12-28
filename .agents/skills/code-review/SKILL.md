---
name: code-review
description: Review changed code before acceptance: correctness, scope, readability, error handling, tests, and maintainability, with findings rated CRITICAL, HIGH, MEDIUM, or LOW and file references. Use after implementation and before testing, or when the user asks for a code review.
---

# Code review

Review is a gate, not a style pass. Approve only when the change is correct, in scope, and proven by checks.

## Scope

1. Identify what changed.
   - Use `git status` and `git diff` when the folder is a git repository.
   - Otherwise read the files named in the task handoff.
2. Read the task, acceptance criteria, and relevant docs.
3. Read the changed files and enough surrounding code to judge them.
4. Check the project checks: lint, typecheck, test, build. Record each exact command and result.

## What to check

Use `references/checklist.md` for the full list. Check at least:
- Correctness against the acceptance criteria.
- Scope: no unrelated edits or drive-by refactors.
- Clear names, small functions, no duplicated logic without a reason.
- Error handling and edge cases.
- Input validation and access checks on changed paths.
- Tests for meaningful changes, including failure cases.
- Docs updated where behavior changed.
- No secrets, no debug output left behind, no commented-out code.

For security-sensitive paths, also use `references/security-checklist.md` or hand off to `security-engineer`.

## Severity

| Severity | Meaning | Examples |
| --- | --- | --- |
| CRITICAL | Must fix before anything else | Data loss, security hole, broken core function, failing checks |
| HIGH | Must fix before acceptance | Wrong behavior, missing access check, risky path with no test |
| MEDIUM | Fix soon | Edge-case bug, unclear logic, missing error state |
| LOW | Optional or style | Naming suggestion, small clarity note |

## Finding format

Each finding must include:
- Severity: CRITICAL, HIGH, MEDIUM, or LOW
- Location: file path and line, or function name
- Problem: what is wrong
- Impact: why it matters
- Fix: a concrete change

## Verdict

- APPROVED: no CRITICAL or HIGH findings, checks pass or cannot run for a stated reason.
- APPROVED WITH NOTES: no CRITICAL or HIGH findings, with MEDIUM or LOW notes.
- CHANGES REQUESTED: at least one CRITICAL or HIGH finding, or checks failed.

A failed check means CHANGES REQUESTED, even if the code looks right.

## Rules

- Review is read-only. Do not edit code, tests, or docs during review.
- Do not approve your own work.
- Do not report personal style preferences as defects. Match the project conventions.
- Do not weaken, skip, or delete tests to make a check pass.
- Do not edit `docs/TASKS.md`. Report the verdict in the handoff.
- If you could not read a file or run a check, say so. Do not call it verified.
