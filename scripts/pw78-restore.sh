#!/usr/bin/env bash
set -euo pipefail

# Usage: COMPOSE_PROJECT_NAME=slotly-pw78-recovery SLOTLY_PORT=3107 \
#   scripts/pw78-restore.sh evidence/pw78-backup.dump
if [[ -z "${COMPOSE_PROJECT_NAME:-}" ]]; then
  echo "Set COMPOSE_PROJECT_NAME to the Compose project whose database will be restored." >&2
  exit 2
fi
if [[ $# -ne 1 || ! -f "$1" ]]; then
  echo "Usage: scripts/pw78-restore.sh path/to/backup.dump" >&2
  exit 2
fi

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
docker compose -p "$COMPOSE_PROJECT_NAME" \
  -f "$root_dir/docker-compose.yml" -f "$root_dir/docker-compose.pw78.yml" exec -T db \
  pg_restore -U slotly -d slotly --no-owner --clean --if-exists --exit-on-error < "$1"
echo "Restore completed into Compose project: $COMPOSE_PROJECT_NAME"
