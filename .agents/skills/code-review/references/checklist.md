# Code review checklist

Use this list for a full review. Skip items that do not apply and say so.

## 1. Task fit

- [ ] The change meets each acceptance criterion.
- [ ] The change stays inside the approved write scope.
- [ ] No unrelated refactoring, formatting churn, or file moves.
- [ ] No unfinished code, TODOs without an owner, or commented-out blocks.
- [ ] Docs that describe changed behavior are updated.

## 2. Correctness

- [ ] Logic matches the requirement and business rules.
- [ ] Boundary cases are handled: empty, zero, one, many, max size.
- [ ] Invalid input gets a clear error, not a crash.
- [ ] Async work handles errors, timeouts, and cancellation.
- [ ] State changes are consistent; partial failures do not leave bad data.
- [ ] No off-by-one, race, or ordering error in the changed paths.

## 3. Security basics

- [ ] Input is validated at the boundary.
- [ ] Protected paths check authentication and authorization, including record ownership or role.
- [ ] Queries are parameterized; no raw user text in queries or commands.
- [ ] Output is escaped for its context.
- [ ] No secrets, tokens, or keys in code, logs, client bundles, or tests.
- [ ] Errors do not leak stack traces or internal details to users.

## 4. Design and readability

- [ ] Names say what the thing is or does.
- [ ] Functions are small and do one job.
- [ ] Logic is not duplicated without a reason.
- [ ] Abstractions match the project size; no needless layers.
- [ ] Module boundaries are respected.
- [ ] Comments explain why, not what.

## 5. Error handling

- [ ] Errors are caught where they can be handled.
- [ ] Error messages are useful to the user and safe to show.
- [ ] Logs include useful context but no secrets or personal data.
- [ ] Failure paths return the right status codes or error shapes.

## 6. Tests

- [ ] Meaningful behavior changes have tests.
- [ ] Tests cover the happy path, failure cases, and at least one boundary.
- [ ] Tests check behavior, not private details.
- [ ] No test was skipped, deleted, or weakened to get a pass.
- [ ] The reported test output matches the current code.

## 7. Performance and data

- [ ] List queries are paginated or bounded.
- [ ] No obvious N+1 query or repeated heavy work in a loop.
- [ ] Indexes exist for new query patterns (coordinate with the schema).
- [ ] Large payloads are limited.

## 8. Dependencies and config

- [ ] No new dependency without approval and a stated reason.
- [ ] Config changes have safe defaults.
- [ ] Environment variable names are documented; no real values are written.
- [ ] No change to build, CI, or deploy files outside scope.

## 9. Evidence

- [ ] Lint command and result recorded.
- [ ] Typecheck command and result recorded.
- [ ] Test command and result recorded.
- [ ] Build result recorded, when a build exists.
- [ ] Any check not run is named with the reason.

## Verdict reminder

- CRITICAL or HIGH finding, or a failing check -> CHANGES REQUESTED.
- No CRITICAL or HIGH, with smaller notes -> APPROVED WITH NOTES.
- Clean -> APPROVED.
