# Adora株式会社 (Premium Entitlement Reconciler)

## Overview

This service maintains the canonical premium entitlement state for users across multiple subscription providers.

Supported entitlement sources:

- STORE
- CARRIER
- MARKETPLACE

The service ingests subscription events from different systems, reconciles entitlement state, and exposes a single source of truth through an API.

---

## Features

### Store Webhook Processing

Endpoint:

```http
POST /webhooks/store
```

Handles:

- INITIAL_PURCHASE
- RENEWAL
- CANCELLATION
- BILLING_ISSUE
- EXPIRATION
- UN_CANCELLATION

#### Example

```bash
curl -X POST http://localhost:3000/webhooks/store \
-H "Content-Type: application/json" \
-d '{
  "eventId":"evt_100",
  "userId":"u_11",
  "type":"INITIAL_PURCHASE",
  "eventTimeMs":1000,
  "productId":"premium_monthly"
}'
```

Response:

```json
{
  "success": true
}
```

---

### Carrier Polling

A background worker runs every 5 minutes.

For every user whose entitlement source is CARRIER:

```http
GET /mock/carrier/plan?userId=<userId>
```

curl http://localhost:3000/mock/carrier/plan?userId=u_42

Possible responses:

```json
{
  "status": "active"
}
```

```json
{
  "status": "inactive"
}
```

```json
{
  "status": "api_error"
}
```

The mock endpoint randomizes responses:

- 85% active
- 10% inactive
- 5% api_error

Concurrency protection:

```sql
FOR UPDATE SKIP LOCKED
```

is used to prevent multiple worker instances from processing the same rows.

---

### Marketplace Bulk Revoke

Endpoint:

```http
POST /webhooks/marketplace/revoke
```

#### Example

```bash
 curl -X POST \
 http://localhost:3000/webhooks/marketplace/revoke \
-H "Content-Type: application/json" \
-d '{
  "userIds":["u_11", "u_12"]
}'
```

Response:

```json
{ "success": true, "revokedUsers": 2 }
```

Only marketplace-granted access is revoked.

Users with STORE or CARRIER access remain unaffected.

---

### Entitlement Read API

Endpoint:

```http
GET /users/:id/entitlement
```

#### Example

```bash
curl http://localhost:3000/users/u_11/entitlement
```

Response:

```json
{
  "active": true,
  "source": "STORE",
  "expiresAt": null,
  "lastChangedAt": "2026-06-01T18:06:18.575Z",
  "reason": "INITIAL_PURCHASE"
}
```

Returns the canonical entitlement state.

---

### Expiration Notifications

When entitlement expires within 24 hours:

```text
your premium expires soon
```

is scheduled.

Notifications are stored in:

```sql
notifications
```

A background worker processes due notifications and marks:

```sql
sent_at
```

Important guarantee:

Each expiring-soon notification is scheduled at most once.

---

## Architecture

### Core Tables

#### store_events

Stores raw store webhook events.

Purpose:

- Deduplication
- Auditability
- Event ordering validation

---

#### entitlement_sources

Stores entitlement state for each source separately.

Examples:

```text
u_42 STORE active
u_42 MARKETPLACE inactive
u_42 CARRIER active
```

This table allows each source to be managed independently.

---

#### entitlements

Canonical entitlement state.

Used by:

```http
GET /users/:id/entitlement
```

Contains the final reconciled state.

---

#### notifications

Stores scheduled notifications.

---

#### entitlement_audit

Stores entitlement transition history.

Used for future timeline reconstruction.

---

## Entitlement Reconciliation Strategy

Each source maintains its own state.

Priority order:

```text
STORE
CARRIER
MARKETPLACE
```

Example:

| Source      | Active |
| ----------- | ------ |
| STORE       | false  |
| CARRIER     | true   |
| MARKETPLACE | true   |

Result:

```text
active=true
source=CARRIER
```

The highest-priority active source becomes the canonical entitlement.

---

## Handling Edge Cases

### Duplicate Store Events

Store events are deduplicated using:

```sql
store_events.event_id
```

which is a primary key.

Duplicate deliveries are ignored.

---

### Out-of-Order Events

Every source stores:

```sql
last_event_time_ms
```

Older events arriving after newer events are ignored.

---

### Late Arriving Events

Late events are accepted but do not overwrite newer state.

Only events newer than the current source state can modify entitlement.

---

### Concurrent Carrier Workers

Workers use:

```sql
FOR UPDATE SKIP LOCKED
```

to prevent double-processing.

This allows multiple worker instances to run safely.

---

## Local Environment Setup

### Prerequisites

- Docker
- Docker Compose
- Node.js 20+

---

### Start Everything

```bash
docker compose up --build
```

### Access the Service

API Base URL:

```http
http://localhost:3000
```

Postgres:

```text
localhost:5432
```

Health Check:

```
curl http://localhost:3000/health
```

Expected response:

```
API is healthy
```

---

### Run Tests

```bash
npm test
```

---

## Test Coverage

Implemented tests cover:

- Duplicate store events
- Out-of-order store events
- Late-arriving store events
- State transitions
- Carrier inactive plans
- Carrier API errors
- Marketplace revoke behavior
- Notification scheduling

---

## If I Had Another Week

- Add API versioning
- Host dev environment on a server with CI/CD
- Work on database migration library/tool
- Add structured logging

## Author

Rai Saubhagya
raisaubhagya@gmail.com
