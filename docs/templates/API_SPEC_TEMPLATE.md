# API Specification

> Template. Owner: api-architect. Copy to `docs/API_SPEC.md`. Remove guide lines.

## 1. Overview

- Base URL:
- API style: REST
- Auth method:
- Versioning rule:
- Related docs: system design, database schema

## 2. Conventions

- Request and response format: JSON
- Error shape:

```
{
  "error": {
    "code": "MACHINE_CODE",
    "message": "Human readable text",
    "details": []
  }
}
```

- Pagination:
- Rate and size limits:
- Idempotency for retried writes:

## 3. Endpoints

### <METHOD> <path>

- Purpose:
- Auth: required / public
- Authorization rule: who may call it, on which records
- Rate limit:

Request

| Part | Field | Type | Required | Rules |
| --- | --- | --- | --- | --- |
| path | | | yes | |
| query | | | no | |
| body | | | | |

Response

| Status | When | Body |
| --- | --- | --- |
| 200 | Success | <shape> |
| 400 | Invalid input | Error shape |
| 401 | Not signed in | Error shape |
| 403 | Not allowed | Error shape |
| 404 | Not found | Error shape |

Example

```
Request:  GET /api/example?limit=20
Response: 200 {"items": [], "nextCursor": null}
```

## 4. Shared objects

| Object | Fields | Notes |
| --- | --- | --- |
| | | |

## 5. Changes and compatibility

| Date | Endpoint | Change | Breaking? |
| --- | --- | --- | --- |
| | | | |

## 6. Open questions

- ASSUMPTION: ...
