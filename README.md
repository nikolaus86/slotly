# Slotly — Booking workspace

Cloud Computing · Practical Works 5–6

Slotly is a multi-tenant SaaS prototype for managing appointments. Two independent organizations use the same Next.js application and PostgreSQL database. The server identifies each tenant from its demo bearer token, scopes every booking operation to that tenant and enforces a different plan allowance.

## 1. Requirements

Docker Desktop (running) or Docker Engine with Docker Compose v2. Commands below work in Git Bash/UCRT64 or Linux. All records and credentials are synthetic demo data. The application is bound to the local machine only.

## 2. Build and start

From the project directory (where `docker-compose.yml` is located):

```bash
docker compose up -d --build
docker compose ps
docker compose exec -T app npx prisma db push
docker compose exec -T app npm run db:seed
```

Open <http://localhost:3000>. If startup fails, inspect `docker compose logs app db`. Seeding creates or updates the two demo tenant accounts and does not erase existing bookings. The database persists in the `slotly-data` Docker volume. `docker compose down` stops the services without deleting the data.

## 3. Demo accounts and workflow

| Client | Organization | Plan | Active bookings | Demo token |
|---|---|---|---:|---|
| A | Nova Studio | Free | 3 | `slotly_demo_token_a` |
| B | Beauty Point | Pro | 10 | `slotly_demo_token_b` |

Select a workspace in the left sidebar, enter a synthetic customer, choose a service and date, and click **Create booking**. Search, open or delete existing bookings. The usage indicator shows the count and available allowance. Attempting an additional booking at the limit is rejected by the server, not just the UI.

## 4. API

Every endpoint verifies `Authorization: Bearer TOKEN`. The server never trusts a client-supplied tenant ID.

| Method | Endpoint | Success | Errors |
|---|---|---|---|
| GET | `/api/tenant` | 200 | 401 |
| GET | `/api/bookings` | 200 | 401 |
| POST | `/api/bookings` | 201 | 400, 401, 403 |
| GET | `/api/bookings/:id` | 200 | 401, 404 |
| DELETE | `/api/bookings/:id` | 200 | 401, 404 |

```bash
curl -i http://localhost:3000/api/bookings \
  -H 'Authorization: Bearer slotly_demo_token_a'

curl -i -X POST http://localhost:3000/api/bookings \
  -H 'Authorization: Bearer slotly_demo_token_b' \
  -H 'Content-Type: application/json' \
  -d '{"customerName":"Demo customer","service":"Consultation","date":"2027-01-15"}'
```

Use the returned booking ID for `GET /api/bookings/ID` with token B, then with token A to demonstrate isolation. B receives 200; A receives 404. The response for a nonexistent record is also 404.

## 5. Reproduce the acceptance checks (fresh test store)

The automated script requires both demo tenants to have zero bookings. To protect your existing data, use a separate Compose project and alternate host port, rather than deleting an existing volume. Use a new project name if the suggested name was previously used.

```bash
export COMPOSE_PROJECT_NAME=slotly-pw56
export SLOTLY_PORT=3001
docker compose up -d --build
docker compose exec -T app npx prisma db push
docker compose exec -T app npm run db:seed
mkdir -p evidence
set -o pipefail
docker compose exec -T app node scripts/acceptance.mjs | tee evidence/pw6-acceptance.json
```

If the script reports a connection error, check the container logs and app readiness. The script runs inside the app container, so its URL remains `http://127.0.0.1:3000`. If it fails after creating bookings, use another fresh Compose project for a complete rerun. On successful execution the JSON contains `"passed": true`; inspect the `checks` array for expected and actual results. The script exits nonzero on any failed assertion and still emits the observed evidence.

Open <http://localhost:3001> for screenshots of A with three records and B with four records. The test suite also verifies cross-tenant read/delete rejection, B's unchanged record, invalid credentials and invalid input. Keep the actual evidence JSON in the repository and update `docs/test-results.md` with the observed outcomes before submission.

To stop this test project without erasing its data:

```bash
docker compose down
unset COMPOSE_PROJECT_NAME SLOTLY_PORT
```

## 6. Design brief and submission

- [Practical Work 5 design brief](docs/project-description.md) — idea, workflow, architecture diagram, plans, acceptance checks.
- [Practical Work 6 test results](docs/test-results.md) — implementation changes and results to complete after local testing.
- `scripts/acceptance.mjs` — automated checks against the real HTTP API.
- `evidence/` — generated HTTP evidence and optional screenshots.

Commit the source code, Dockerfile, Compose configuration, README, documentation and actual test evidence. Do not commit `.env`, private data, dependencies or build artifacts. Demo tokens in this repository are public test values, not production credentials.

## 7. Implementation notes

A PostgreSQL transaction with a row lock serializes booking creation per tenant. Every booking read and deletion is scoped by tenant ID; deletion uses one atomic filtered query. The database schema is unchanged from the original Slotly project. This prototype does not implement real user registration, billing, production authentication, encrypted secret management or audit logs. The design is intentionally limited to the assignment scope.

## 8. Practical Works 7–8: backup and recovery

The detailed English lab-by-lab report, timing calculations, API evidence and screenshots are in [docs/pw78-report.md](docs/pw78-report.md). The screenshots show seven bookings before failure, the empty store during the failure simulation, the five original bookings after recovery, and the recovered app after accepting a new record. The PostgreSQL database is the booking data store; no separate file store is used. `scripts/pw78-backup.sh` creates a custom-format `pg_dump` on the host under `evidence/`, outside the Docker volume. `scripts/pw78-restore.sh` restores that file into the database of the selected Compose project. The scripts use `docker-compose.pw78.yml` to expose only the test PostgreSQL port on localhost.

The recorded run used working Compose project `slotly-pw78-final-20261208` and recovery project `slotly-pw78-final-recovery-20261208`, port 55432 for PostgreSQL and port 3107 for the local Next.js process. This split-process setup was used because `npm ci` did not finish in the app image build in this environment; the database volume, failure simulation and restored database were all Docker resources. Use a fresh project name for each rerun so its volume is isolated.

```bash
export COMPOSE_PROJECT_NAME=slotly-pw78-demo
docker compose -p "$COMPOSE_PROJECT_NAME" -f docker-compose.yml -f docker-compose.pw78.yml up -d db
export DATABASE_URL=postgresql://slotly:slotlypass@127.0.0.1:55432/slotly
npx prisma db push
npm run db:seed
npx next dev --hostname 127.0.0.1 --port 3107
```

In another terminal, from the repository root:

```bash
export COMPOSE_PROJECT_NAME=slotly-pw78-demo
export SLOTLY_BASE_URL=http://127.0.0.1:3107
node scripts/pw78-api.mjs create-originals
bash scripts/pw78-backup.sh evidence/pw78-backup.dump
node scripts/pw78-api.mjs create-after
```

To demonstrate an empty store and recover the backup, stop the original database and start a fresh Compose project. Keep the API process running so the URL stays the same:

```bash
docker compose -p slotly-pw78-demo -f docker-compose.yml -f docker-compose.pw78.yml stop db
export COMPOSE_PROJECT_NAME=slotly-pw78-recovery
docker compose -p "$COMPOSE_PROJECT_NAME" -f docker-compose.yml -f docker-compose.pw78.yml up -d db
export DATABASE_URL=postgresql://slotly:slotlypass@127.0.0.1:55432/slotly
npx prisma db push
npm run db:seed
node scripts/pw78-api.mjs verify-empty
bash scripts/pw78-restore.sh evidence/pw78-backup.dump
node scripts/pw78-api.mjs verify-recovered
```

For a different rerun, use new Compose project names and change the published test port in `docker-compose.pw78.yml` if port 55432 is occupied. These commands create synthetic demo bookings in their own database volume.
