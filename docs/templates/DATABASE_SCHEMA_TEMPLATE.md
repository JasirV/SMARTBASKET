# Database Schema

> Template. Owner: database-architect. Copy to `docs/DATABASE_SCHEMA.md`. Remove guide lines.

## 1. Overview

- Data store and version:
- Conventions: naming, ID strategy, timestamps, soft delete (if used)
- Related docs: system design, API spec

## 2. Entities

### <Entity name>

| Field | Type | Required | Default | Constraints | Notes |
| --- | --- | --- | --- | --- | --- |
| id | | yes | | unique | |
| | | | | | |

Indexes:

| Index | Fields | Type | Query it serves |
| --- | --- | --- | --- |
| | | | |

## 3. Relationships

```mermaid
erDiagram
  ENTITY_A ||--o{ ENTITY_B : has
```

Describe each relationship, its delete rule, and whether it is embedded or referenced.

## 4. Migrations

| Migration ID | Change | Forward steps | Rollback steps | Data risk | Verification query |
| --- | --- | --- | --- | --- | --- |
| M-001 | | | | None / DESTRUCTIVE | |

Rules:
- Mark any step that drops, truncates, overwrites, or backfills real data as DESTRUCTIVE.
- A DESTRUCTIVE step needs explicit user approval and a backup or snapshot plan. Do not run it.
- Developers apply migration scripts unless a task explicitly lets the database-architect run them.

## 5. Retention and access rules

- Who reads or writes each entity:
- Retention or deletion rules:
- Sensitive fields and how they are protected:

## 6. Open questions

- ASSUMPTION: ...
