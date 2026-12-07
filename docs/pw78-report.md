# Practical Works 7–8: SaaS Data Backup and Recovery

**Application:** Slotly booking workspace  
**Environment:** Local development application with PostgreSQL running in Docker Compose  
**Test tenant:** Beauty Point (tenant ID 2)  
**Test data:** Synthetic booking records

## Executive summary

This experiment tested a PostgreSQL backup and restore for Slotly. Five bookings were created and included in a custom-format `pg_dump`. Two additional bookings were created after the snapshot. A separate, newly initialized Docker database volume was then used to simulate loss of the working store. The empty database returned no bookings. Restoring the dump returned the five snapshot records with their original IDs and field values; the two later bookings were absent. A post-recovery write was created and read back successfully.

| Measure | Observed result | Proposed objective | Result |
|---|---:|---:|---|
| Recovery time (RTO measure) | 83.428 seconds | 5 minutes maximum | Met |
| Snapshot-to-failure interval (RPO measure) | 62.629 seconds | 5 minutes maximum | Met |
| Records recovered from snapshot | 5 | 5 pre-snapshot records | Met |
| Records lost in this test | 2 | — | Both were created after the snapshot |

## Application and data-store scope

Slotly persists organizations and bookings in PostgreSQL. The database is the only store needed for this booking-recovery scenario; the application does not keep booking attachments or other booking data in a separate file store. PostgreSQL data is held in the Compose-managed `slotly-data` volume. The backup dump is written under the repository's `evidence/` directory on the host, outside that volume, so it remains available when the working volume is stopped or replaced.

For this run, the Next.js development server ran on the Windows host at `http://127.0.0.1:3107`, while PostgreSQL ran in Docker and was published on `127.0.0.1:55432`. This split-process setup was used because the application-image build did not finish its `npm ci` step in the available environment. The database, working volume, empty failure volume, and restored volume were Docker-managed. The report therefore demonstrates recovery of the persistent data store and the application's read/write access to it; it does not claim that the Next.js process itself ran in a container.

## Practical Work 7 — Create a backup

### 7.1 Identify the data store

The application's booking API reads and writes PostgreSQL. There is no separate file store involved in the booking records used here. The `docker-compose.pw78.yml` override publishes the test PostgreSQL port to localhost. The backup script runs `pg_dump` inside the database container and redirects the resulting dump to the host repository, rather than into the database volume.

### 7.2 Create five pre-snapshot records

Using the Beauty Point demo tenant, the API created the following five records. The API evidence file [`pw78-before-backup.json`](../evidence/pw78-before-backup.json) records the HTTP operation and all returned fields.

| Booking ID | Customer name | Service | Appointment date | Status |
|---:|---|---|---|---|
| 1 | `PW78 original 01` | Consultation | 2027-01-15 | Confirmed |
| 2 | `PW78 original 02` | Consultation | 2027-01-15 | Confirmed |
| 3 | `PW78 original 03` | Consultation | 2027-01-15 | Confirmed |
| 4 | `PW78 original 04` | Consultation | 2027-01-15 | Confirmed |
| 5 | `PW78 original 05` | Consultation | 2027-01-15 | Confirmed |

### 7.3 Create and verify the backup

The backup command is reproducible with [`scripts/pw78-backup.sh`](../scripts/pw78-backup.sh). It writes a PostgreSQL custom-format dump and a metadata file containing the snapshot start and finish times, Compose project, database name, and SHA-256 checksum.

```bash
export COMPOSE_PROJECT_NAME=slotly-pw78-demo
bash scripts/pw78-backup.sh evidence/pw78-backup.dump
```

The recorded backup is [`pw78-backup.dump`](../evidence/pw78-backup.dump). Its checksum and snapshot metadata are in [`pw78-backup.dump.meta.txt`](../evidence/pw78-backup.dump.meta.txt).

- Snapshot start: **2026-12-07 21:45:31 UTC** (**2026-12-08 00:45:31 MSK**)
- Snapshot finish: **2026-12-07 21:45:31 UTC**
- SHA-256: `97a79c3a3017fc12a059ff999166d687535959cd30c36fc472ab0cace16f6fcb`
- Storage location: repository `evidence/` folder on the host, outside the active Docker database volume

The snapshot time is the time recorded by the backup script immediately around `pg_dump`. The one-second timestamp precision in the metadata is sufficient for this short classroom experiment.

### 7.4 Add two post-snapshot records

After the backup completed, the API created two additional bookings:

| Booking ID | Customer name | Service | Appointment date | Status |
|---:|---|---|---|---|
| 6 | `PW78 after backup 01` | Consultation | 2027-01-15 | Confirmed |
| 7 | `PW78 after backup 02` | Consultation | 2027-01-15 | Confirmed |

The list response contained seven records. The full response is preserved in [`pw78-seven-before-failure.json`](../evidence/pw78-seven-before-failure.json). The screenshot below shows the seven-record state in the Slotly interface.

![Slotly showing all seven bookings before the simulated failure](../evidence/pw78-seven-before-failure.jpg)

*Figure 1. Seven bookings were visible before the failure: five snapshot records and two created afterward.*

## Practical Work 8 — Recover after a failure

### 8.1 Simulate loss of the working store

The simulated failure started at **2026-12-07 21:46:33.629 UTC** (**2026-12-08 00:46:33.629 MSK**). The original database service was stopped, and the application was pointed to a different Compose project with a newly initialized empty PostgreSQL volume. The simulation did not delete the original volume or the host-side backup. The event and project names are recorded in [`pw78-timeline.json`](../evidence/pw78-timeline.json).

The API returned HTTP 200 with a count of zero in the empty store; see [`pw78-empty-after-failure.json`](../evidence/pw78-empty-after-failure.json). The application interface likewise showed **Bookings 0** and **No bookings yet** for Beauty Point.

![Slotly showing no bookings in the clean failure database](../evidence/pw78-empty-after-failure.jpg)

*Figure 2. The isolated clean store contains zero bookings, so the previous data is unavailable from the active database.*

### 8.2 Restore the snapshot

The dump was restored into the clean database using [`scripts/pw78-restore.sh`](../scripts/pw78-restore.sh):

```bash
export COMPOSE_PROJECT_NAME=slotly-pw78-recovery
bash scripts/pw78-restore.sh evidence/pw78-backup.dump
```

For the recorded run, Prisma's schema and the synthetic demo tenants were initialized in the new Compose project before the dump was restored. The restored records were checked through the application API and interface.

### 8.3 Verify the five recovered records and the missing two

The recovery verification returned exactly the five original booking IDs (1–5). For each one, the experiment read the record by ID and compared its ID, tenant ID, customer name, service, date, and status with the list response. All five matched the pre-backup values. The checks also confirmed that `PW78 after backup 01` and `PW78 after backup 02` were absent.

The interface displayed the five original bookings after restoration. The screenshot filters the list for `PW78 original` so the five recovered rows can be inspected clearly; the API verification recorded a count of exactly five before creating the write-check record.

![Slotly showing the five original bookings restored from the snapshot](../evidence/pw78-five-after-recovery.jpg)

*Figure 3. Five snapshot records are present after restore; IDs 1–5, names, service, date, and confirmed status match the original records.*

The unfiltered interface view after the write check shows all five original bookings plus the newly accepted record:

![Five recovered bookings and the new write-check booking in Slotly](../evidence/pw78-six-after-write.jpg)

*Figure 4. The restored app displays the five original records and the new `PW78 recovered write check` record.*

The full API verification, including individual reads and the post-recovery write/read, is in [`pw78-after-recovery.json`](../evidence/pw78-after-recovery.json). The new synthetic booking `PW78 recovered write check` was created with HTTP 201 and read back by ID with HTTP 200; the returned fields matched. The booking received ID 6 because the database sequence had also been restored to the snapshot's state. This confirms that the recovered application accepted and returned new data.

### 8.4 Timing, data loss, and objectives

The timed run's failure-start timestamp is `2026-12-07T21:46:33.629Z`. The recovery verification completed at `2026-12-07T21:47:57.057Z`.

**Measured recovery time:**

```text
21:47:57.057 − 21:46:33.629 = 83.428 seconds
```

This measurement runs from the start of the failure simulation until the API had successfully listed and individually read the restored records, created a new record, and read it back. It includes initializing the clean database, restoring the dump, and completing the API checks.

**Potential data-loss window:**

```text
21:46:33.629 − 21:45:31.000 = 62.629 seconds
```

This is the elapsed time between the restored snapshot and the simulated failure. Two bookings were created in that interval, so **two records were actually lost** in the recovery: IDs 6 and 7 from the post-snapshot state. These two records are absent because neither was part of the backup. The five records created before the snapshot were recovered.

Proposed service objectives for this small local SaaS prototype:

- **RTO: 5 minutes maximum.** The measured 83.428 seconds is below five minutes, so the RTO target was met in this test.
- **RPO: 5 minutes maximum.** The measured snapshot-to-failure interval was 62.629 seconds, below five minutes, so the RPO target was met in this test. The realized loss was two records.

These are proposed objectives for the assignment demonstration, not production service guarantees. A production RTO/RPO would require operational monitoring, backup scheduling, off-host retention, and repeated recovery tests.

### 8.5 Why five records returned and how backup frequency affects loss

The restore recovered exactly five records because the dump was taken after IDs 1–5 existed and before IDs 6–7 were created. A database restore reproduces the database state represented by its snapshot; it cannot include later changes that were never copied to that backup. The schema, tenant setup, and backup were sufficient to return the same original booking contents.

More frequent successful backups or continuous transaction-log archiving shorten the interval between a recoverable snapshot and a failure, which reduces the maximum amount of data at risk. Less frequent backups lengthen that interval and can increase the number of records lost. Backup frequency alone is not a guarantee: a backup must complete, be retained separately, and be restorable.

## Reproduce the experiment

The scripts and Compose override are committed with the project. A fresh run should use new Compose project names and an unused localhost port if `55432` is already occupied. The full setup and command sequence is documented in [README.md, Practical Works 7–8](../README.md#8-practical-works-7-8-backup-and-recovery).

The key sequence is:

1. Start a test PostgreSQL project; initialize the schema and seed demo tenants.
2. Set `SLOTLY_BASE_URL=http://127.0.0.1:3107` and create the five records with `node scripts/pw78-api.mjs create-originals`.
3. Run `bash scripts/pw78-backup.sh evidence/pw78-backup.dump`.
4. Create two post-backup records with `node scripts/pw78-api.mjs create-after`.
5. Stop the original database project and start a different project with a fresh volume; initialize it and record the empty response using `node scripts/pw78-api.mjs verify-empty`.
6. Restore the dump with `bash scripts/pw78-restore.sh evidence/pw78-backup.dump` and verify recovery with `node scripts/pw78-api.mjs verify-recovered`.

The evidence files are machine-readable HTTP responses and timestamps. The screenshots document the seven-record state before the final failure, the empty state after switching to a clean volume, and the recovered state after restore. The API evidence records exactly five recovered rows before the separate new-write check.
