# System Design

> Template. Owner: system-architect. Copy to `docs/SYSTEM_DESIGN.md`. Remove guide lines. Keep it as short as the change allows.

## 1. Overview

- Purpose:
- Scope:
- Related docs: PRD, user stories, business rules

## 2. Requirements that shape the design

| Requirement | Design impact |
| --- | --- |
| | |

## 3. Architecture

### Components

```mermaid
flowchart LR
  client[Client] --> app[Application]
  app --> db[(Data store)]
```

Describe each component in one or two lines. Name its owner and boundary.

### Key flow

```mermaid
sequenceDiagram
  participant U as User
  participant C as Client
  participant A as API
  participant D as Data store
  U->>C: Action
  C->>A: Request
  A->>D: Query
  D-->>A: Result
  A-->>C: Response
  C-->>U: View
```

## 4. Modules and boundaries

| Module | Responsibility | Owns data | Public interface |
| --- | --- | --- | --- |
| | | | |

## 5. Architecture style choice

- Default choice: modular monolith.
- If a service, queue, cache, or extra infrastructure is added: state the requirement that needs it and the simpler option that was rejected.

## 6. Cross-cutting concerns

- Security and trust boundaries:
- Error handling and logging:
- Performance and caching:
- Reliability, timeouts, retries, idempotency:
- Configuration and secrets:

## 7. Data and API

- Data model: see `docs/DATABASE_SCHEMA.md`
- API contract: see `docs/API_SPEC.md`

## 8. Risks and trade-offs

| Risk or trade-off | Impact | Decision |
| --- | --- | --- |
| | | |

## 9. Decisions (ADRs)

| ADR | Decision | Status |
| --- | --- | --- |
| ADR-001 | | Proposed |

## 10. Open questions

- ASSUMPTION: ...
