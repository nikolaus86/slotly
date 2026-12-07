#!/usr/bin/env bash
set -euo pipefail

# Usage: COMPOSE_PROJECT_NAME=slotly-pw78 SLOTLY_PORT=3107 \
#   scripts/pw78-backup.sh [output.dump]
if [[ -z "${COMPOSE_PROJECT_NAME:-}" ]]; then
  echo "Set COMPOSE_PROJECT_NAME to the Compose project that owns the database." >&2
  exit 2
fi

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
output="${1:-$root_dir/evidence/pw78-backup.dump}"
mkdir -p "$(dirname "$output")"
snapshot_started_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
docker compose -p "$COMPOSE_PROJECT_NAME" \
  -f "$root_dir/docker-compose.yml" -f "$root_dir/docker-compose.pw78.yml" exec -T db \
  pg_dump -U slotly -d slotly -Fc --no-owner > "$output"
snapshot_finished_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
sha256="$(sha256sum "$output" | awk '{print $1}')"
cat > "${output}.meta.txt" <<EOF
snapshot_started_at_utc=$snapshot_started_at
snapshot_finished_at_utc=$snapshot_finished_at
compose_project=$COMPOSE_PROJECT_NAME
database=slotly
sha256=$sha256
EOF
printf 'Backup: %s\nSnapshot window (UTC): %s — %s\nSHA-256: %s\n' \
  "$output" "$snapshot_started_at" "$snapshot_finished_at" "$sha256"
