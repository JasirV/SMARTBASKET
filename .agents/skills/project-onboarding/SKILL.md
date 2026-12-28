---
name: project-onboarding
description: Inspect an existing project and write docs/PROJECT_CONTEXT.md with the real stack, run commands, folder map, conventions, and gaps. Use at the start of work in a new or changed repository, or when the team needs current project facts before planning.
---

# Project onboarding

Use this skill before planning work in a folder that the team has not inspected yet.
The output is `docs/PROJECT_CONTEXT.md`. The facts in it must come from real files.

## Steps

1. Check the workspace state.
   - Use `list_directory` and `glob` to find top-level files, source folders, config files, and docs.
   - Note if the folder is a git repository (`git status`), and if it has uncommitted changes.
   - Do not edit `.freebuff/` or any user configuration.

2. Find the stack and tooling.
   - Read package and build files: `package.json`, lockfiles, `pyproject.toml`, `go.mod`, `Dockerfile`, CI files, and similar.
   - Read `README.md`, `AGENTS.md`, and any `.agents/` setup.
   - Record versions only when a file states them.

3. Find the real commands.
   - Look for scripts in `package.json`, `Makefile`, CI config, or docs.
   - Record build, lint, typecheck, test, and dev commands exactly as written.
   - If no command exists, write "none found". Do not invent commands.

4. Map the structure.
   - List the main folders and what each one holds.
   - Note the entry points, app boundaries, shared code, and test folders.

5. Note conventions and constraints.
   - Naming, error handling, API style, state management, styling, database access.
   - Paths that must not be touched.
   - Secrets or environment variable names (names only, never values).

6. Check the docs.
   - Compare the docs in `docs/` with the template list in `docs/README.md`.
   - List which owner docs exist and which are missing or stale.

7. Write `docs/PROJECT_CONTEXT.md` with these sections:
   - Project summary
   - Stack and versions
   - Commands (exact)
   - Folder map
   - Conventions
   - Existing docs and their state
   - Risks and gaps
   - Open questions (with `ASSUMPTION:` labels where needed)

## Rules

- Write only `docs/PROJECT_CONTEXT.md`. Do not change source code during onboarding.
- Do not copy secrets, tokens, or full `.env` values into the doc.
- If the folder has no application code yet, say so. List the setup needs instead of guessing commands.
- This skill runs in the main agent. Hand the resulting context to `project-manager` when planning starts.
