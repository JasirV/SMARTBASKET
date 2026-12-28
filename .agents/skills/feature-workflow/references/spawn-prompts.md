# Spawn prompts for the 16 agents

Use these templates when the main agent or `project-manager` spawns an agent.
Replace every `<...>` field. Keep the prompt self-contained: subagents do not see the chat history unless the agent definition sets `includeMessageHistory`.

## Manager loop (main agent)

1. Pick the next duty. Spawn its agent, or read the role prompt from `.agents/<agent-id>.ts` if subagents are not offered and run it yourself. Say which you did.
2. Read the handoff. Check the changed files and the real command output.
3. Have `project-manager` update `docs/TASKS.md` (or update it yourself and say so).
4. Pass the gate, or send the task back to the owner with the findings.

## How to spawn

Call `spawn_agents` with one or more entries:

```
agents: [
  {
    agent_type: "product-manager",
    prompt: "<the full prompt from the template below>"
  }
]
```

- `agent_type` is the agent id: the file name in `.agents/` without `.ts`.
- Max 6 agents per call. Max 20 live subagents per root run.
- Spawn writers one file set at a time. Never spawn two writers for the same file.
- Some Freebuff runs allow only the main agent to spawn. If `spawn_agents` is not available or is refused, the main agent runs the role prompt itself and says so, or `project-manager` returns a Spawn plan.

## Common prompt block

Put this block at the end of every spawn prompt:

```
Read AGENTS.md, docs/WORKFLOW.md, and docs/TASKS.md first.
Task ID: <T-xxx>
Write scope: <exact files, or "none">
Do not edit files outside the write scope or edit docs/TASKS.md.
End with the handoff block from your system prompt.
```

## Templates by phase

### Requirements

**product-manager**
```
Create or update the product docs for: <feature>.
Users: <who>. Problem: <what>. Known constraints: <list>.
Write scope: docs/PRD.md, docs/PRODUCT_ROADMAP.md, docs/USER_STORIES.md.
Keep the MVP small. Give every story testable acceptance criteria. Mark guesses as ASSUMPTION.
```

**business-analyst**
```
Analyze the rules and edge cases for: <feature>.
Read: <docs and files>.
Write scope: docs/BUSINESS_RULES.md.
Return numbered, testable rules and draft story notes for product-manager.
```

**product-designer**
```
Map the user journeys for: <feature or flow>.
Read: docs/PRD.md, docs/USER_STORIES.md, docs/BUSINESS_RULES.md.
Write scope: docs/USER_JOURNEYS.md.
Include success, empty, and failure paths. List screens for ui-ux-designer.
```

### Design

**system-architect**
```
Design the system change for: <feature>.
Read: <requirements, docs, existing code>.
Write scope: docs/SYSTEM_DESIGN.md, docs/ARCHITECTURE_DECISIONS.md.
Prefer a modular monolith. Add an ADR for each hard-to-reverse choice. Keep it short for small changes.
```

**database-architect**
```
Design the data model for: <feature>.
Read: <requirements, design, existing schema>.
Write scope: docs/DATABASE_SCHEMA.md.
Include migration, rollback, and verification steps. Mark destructive steps and do not run them.
```

**api-architect**
```
Design the API contract for: <feature>.
Read: <requirements, design, schema, existing routes>.
Write scope: docs/API_SPEC.md.
For each endpoint give auth, authorization, input validation, outputs, errors, and limits.
```

**ui-ux-designer**
```
Design the UI for: <screens or flows>.
Read: docs/USER_JOURNEYS.md, docs/PRD.md, docs/USER_STORIES.md, existing UI code.
Write scope: docs/UI_UX_GUIDELINES.md, docs/DESIGN_SYSTEM.md.
Cover loading, empty, error, and success states, accessibility, and responsive breakpoints.
```

### Planning

**project-manager**
```
Plan the work for: <goal>.
Read: the docs above and docs/TASKS.md.
Write scope: docs/TASKS.md.
Create tasks with IDs, owners, write scopes, file locks, dependencies, and acceptance criteria.
Then spawn the next needed agents, or return a Spawn plan if spawning is not available.
```

### Implementation

**senior-developer**
```
Implement <T-xxx>: <goal>.
Acceptance criteria: <list>.
Read: <docs, files>. Write scope: <exact files>.
Follow the existing patterns. Add or update tests. Run the project checks and report exact commands and results.
```

**junior-developer**
```
Implement <T-xxx>: <small goal>.
Acceptance criteria: <list>.
Read: <pattern files>. Write scope: <exact files>.
Change only these files. Do not add dependencies or change architecture. Set Proposed status to REVIEW for senior-developer.
```

**frontend-developer**
```
Implement the UI for <T-xxx>: <goal>.
Acceptance criteria: <list>.
Read: <design docs, API spec, components>. Write scope: <exact files>.
Cover loading, empty, error, and responsive states. Run the project checks.
```

**backend-developer**
```
Implement the server change for <T-xxx>: <goal>.
Acceptance criteria: <list>.
Read: <API spec, schema, routes>. Write scope: <exact files>.
Validate input, check authorization, handle errors, add tests, and run the project checks.
```

### Review

**senior-developer (review of junior work)**
```
Review the junior-developer work for <T-xxx>.
Changed files: <paths or diff>. Acceptance criteria: <list>.
Give a verdict: approved, or changes needed. List findings as CRITICAL, HIGH, MEDIUM, or LOW with file and line references.
```

**code-reviewer**
```
Review the changes for <T-xxx>.
Changed files or diff: <paths or diff>. Acceptance criteria: <list>.
Run the project checks if they exist. Report findings by severity with file references and a verdict.
```

**security-engineer**
```
Audit <T-xxx or feature> for security risks.
Scope: <files, endpoints, flows>. Out of scope: <list>.
Report findings by severity with evidence and fixes. State what you did not review and the residual risk.
```

### Testing

**qa-engineer**
```
Verify <T-xxx>: <goal>.
Acceptance criteria: <list>. Changed files: <paths>.
Read: <docs, tests>. Write scope: docs/TEST_PLAN.md and <test files>.
Run the real checks. Give a verdict: PASS, PASS WITH RISKS, or FAIL. Do not approve a failing test.
```

### Infrastructure and release

**devops-engineer**
```
Prepare <build, CI, container, or deployment docs> for <T-xxx or release>.
Read: <design, config files>. Write scope: <exact files>.
Do not deploy, change production, or expose secrets. Mark approval-required steps.
```

### Final report

**project-manager**
```
Close <T-xxx or feature>.
Read: docs/TASKS.md and all handoffs.
Write scope: docs/TASKS.md and the completion report.
Mark a task DONE only with recorded verification evidence. Produce the report with docs/templates/COMPLETION_REPORT_TEMPLATE.md.
```
