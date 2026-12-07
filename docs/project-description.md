# Practical Work 5 — Slotly design brief

## 1. Service idea
Slotly is a SaaS appointment management service for small service businesses such as Nova Studio and Beauty Point. These organizations repeatedly need to record customer appointments and keep their schedules organized. Slotly provides one shared web application where each organization can manage its own bookings without seeing another organization's data. Customers can pay for a higher allowance of active bookings on the Pro plan.

## 2. Workflow and stored records
1. The user selects a demo organization (A or B). The browser sends the corresponding preconfigured bearer token to the API.
2. The server verifies the token against a tenant record and returns the tenant's name, plan and limit.
3. The user enters a customer name, service and appointment date. The server validates the values and checks the current tenant's allowance.
4. If allowed, the server creates a confirmed booking associated with the authenticated tenant. The user can list bookings, open a specific booking, and delete an existing booking.
5. A deleted booking frees one slot in the active-booking allowance.

Stored records: `Tenant` (ID, name, unique demo token, plan, limit) and `Booking` (ID, tenant ID, customer name, service, date, status). No separate file storage is required.

## 3. Shared application architecture

```mermaid
flowchart TD
  A[Client A: Nova Studio / Free] -->|Bearer token A| API[Shared Next.js UI and HTTP API]
  B[Client B: Beauty Point / Pro] -->|Bearer token B| API
  API --> AUTH[Server verifies token and resolves tenant ID]
  AUTH --> CHECK[Tenant-scoped operations and server-side plan limit]
  CHECK --> DB[(Shared PostgreSQL database)]
  DB --> VOL[(Persistent Docker volume)]
```

Both organizations use the same running application and PostgreSQL instance. The server looks up the token in the `Tenant` table and derives the tenant ID from the matching row; it never trusts a tenant ID supplied by the browser. Listing, reading, and deletion use the server-derived tenant ID in their query predicates. Creation assigns the same ID in the transaction. An invalid token returns HTTP 401. A request for another tenant's record returns HTTP 404, without revealing whether that record exists.

## 4. Plans and allowance

| Plan | Demo tenant | Active-booking limit |
|---|---|---:|
| Free | A — Nova Studio | 3 |
| Pro | B — Beauty Point | 10 |

A successful booking creation consumes one slot. Before inserting, the API locks the tenant row inside a PostgreSQL transaction, reads the current allowance and counts existing bookings for that tenant. If the count is at or above the limit, no booking is inserted and HTTP 403 with `BOOKING_LIMIT_REACHED` is returned. The transaction prevents concurrent creation requests from exceeding the limit. The limit is a count of existing records, not a time-based quota. Payment processing is outside the scope of the prototype.

## 5. Acceptance checks

| Check | Starting conditions | Action | Expected result |
|---|---|---|---|
| Normal use | Both tenants initialized with zero bookings | A and B each create, list and read a booking | 201 creation, 200 read/list; each sees only its record |
| Tenant isolation | B has a booking | A requests B's ID; additionally attempts deletion; B reads it again | A receives 404 for both operations; B receives 200 and unchanged data |
| Plan limit | A and B each have one booking | A creates records 2 and 3 and attempts 4; B creates records 2–4 | A's fourth fails with 403; A remains at 3; B succeeds at 4 |

The prototype is designed for local Docker use with synthetic records and public demo credentials, not for production customer data.
