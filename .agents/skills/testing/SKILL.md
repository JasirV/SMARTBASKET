---
name: testing
description: Plan and run verification for a change: choose test types, write test cases and bug reports, run the real checks, and give a PASS, PASS WITH RISKS, or FAIL verdict. Use after review and before a task is marked DONE, or when the user asks for a test plan or QA pass.
---

# Testing and verification

Testing proves whether the work meets its acceptance criteria. A check that was not run is not a pass.

## Inputs

- Task ID and acceptance criteria.
- `docs/BUSINESS_RULES.md`, `docs/API_SPEC.md`, `docs/UI_UX_GUIDELINES.md` when they exist.
- The changed files or diff.
- The commands the project really provides (see `docs/PROJECT_CONTEXT.md` or read the project files).

## Steps

1. Pick the test scope.
   - List what changed and what could break near it.
   - Choose the test types that fit: unit, integration, API, end-to-end, responsive, accessibility, regression.
   - Say what you will not test and why.

2. Design test cases.
   - Happy path.
   - Boundary values (empty, one, many, max length, max size).
   - Invalid input and error paths.
   - Permissions: logged out, wrong user, wrong role.
   - Repeated actions and partial failure.
   - For UI: loading, empty, error, and small-screen states.

3. Write test cases in `docs/TEST_PLAN.md` (or the task detail block) with:
   - ID (TC-001, ...), title, precondition, steps, test data, expected result, actual result, status.

4. Run the real checks.
   - Run the exact lint, typecheck, test, and build commands that exist.
   - Record the command, exit code, and a short result for each.
   - Do not invent commands. If none exist, write "no test command found" and mark the area NOT VERIFIED.

5. Report defects.
   - Each bug: ID, title, severity, environment, steps to reproduce, expected, actual, evidence.
   - Severity: BLOCKER, CRITICAL, MAJOR, MINOR, TRIVIAL.
   - Do not fix product code. Return defects to the owning developer through the handoff.

6. Give a verdict.
   - PASS: all planned checks ran and passed; no open BLOCKER or CRITICAL bug.
   - PASS WITH RISKS: checks passed, but some areas are not verified or MEDIUM bugs remain; list them.
   - FAIL: any check failed, or an open BLOCKER or CRITICAL bug exists.

## Rules

- Never approve a failing test or an open BLOCKER or CRITICAL bug.
- Never delete, skip, or weaken tests to get a pass.
- Do not run tests against production or real user data. Use test data or mocks.
- Report untested areas honestly.
- `qa-engineer` owns `docs/TEST_PLAN.md`. The main agent may run this skill when no agent is spawned; say that it did.
