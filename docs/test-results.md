# Practical Work 6 — Test results

## Environment and implementation changes
The prototype uses Next.js, TypeScript, Prisma, PostgreSQL 16 and Docker Compose. The original booking workflow and Free/Pro plans were retained. The interface was redesigned into a responsive dashboard with tenant switching, plan usage, search, booking detail and notifications. The server now performs strict input validation, atomic tenant-scoped deletion, and serialized booking creation within a transaction to enforce the allowance during concurrent requests. Seeding preserves existing bookings.

## Reproduction and evidence
Run the acceptance procedure in the README on a clean test deployment. It produces `evidence/pw6-acceptance.json`, containing actual status codes, full synthetic response bodies, record IDs, expected and actual outcomes, timestamps and a pass/fail flag. Keep the report and, optionally, screenshots of the A and B workspaces. Do not edit the evidence to claim a result that was not observed.

| Check | Expected | Actual result |
|---|---|---|
| Normal use | 201 create, 200 own list/read for A and B | Pending local Docker execution |
| Tenant isolation | A: 404 read/delete; B: 200 unchanged | Pending local Docker execution |
| Plan limit | A: 403 on fourth, count 3; B: fourth succeeds, count 4 | Pending local Docker execution |
| Additional negative cases | Invalid token 401; invalid date 400 | Pending local Docker execution |

**Execution status:** This archive includes a runnable test suite, but no Docker acceptance run was performed in the preparation environment. Replace the pending results with actual observations from the generated evidence before submission.
