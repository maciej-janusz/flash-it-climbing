#!/usr/bin/env bash
#
# Snapshot the database and the media bucket into one timestamped directory.
#
# Both halves go into the same directory on purpose. A restore has to pair a database
# with the bucket state it belongs to: a Monday dump against a Friday bucket gives you
# beta documents pointing at objects that were never uploaded, and orphaned objects
# nothing references. They are only meaningful together.
#
# Safe to run against a live stack — nothing is stopped and nothing is written to the
# volumes. See restore.sh for the other direction, which is not safe.
#
# Usage:  ./scripts/backup.sh [target-directory]
# Env:    COMPOSE_FILE     compose file to read the stack from (default: docker-compose.prod.yml)
#         RETENTION_DAYS   how long to keep old snapshots (default: 14, 0 disables pruning)

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
BACKUP_ROOT="${1:-$REPO_ROOT/backups}"

compose() { docker compose -f "$COMPOSE_FILE" "$@"; }

die() { echo "backup: $*" >&2; exit 1; }

[ -f "$COMPOSE_FILE" ] || die "no $COMPOSE_FILE in $REPO_ROOT"
[ -f .env ] || die "no .env in $REPO_ROOT — it holds the database name"

# Only MONGO_DB is needed here. The credentials stay inside the mongodb container,
# which already has them in its own environment; they never cross onto the host
# command line, where they would land in shell history and the host process list.
MONGO_DB="$(grep -E '^MONGO_DB=' .env | head -1 | cut -d= -f2- | tr -d '"'"'"'')"
[ -n "$MONGO_DB" ] || die "MONGO_DB is not set in .env"

MONGO_CID="$(compose ps -q mongodb)"
MINIO_CID="$(compose ps -q minio)"
[ -n "$MONGO_CID" ] || die "the mongodb service is not running"
[ -n "$MINIO_CID" ] || die "the minio service is not running"

STAMP="$(date -u +%Y-%m-%dT%H-%M-%SZ)"
DEST="$BACKUP_ROOT/$STAMP"
mkdir -p "$DEST"
# The dump contains every user record in the database; keep it off other accounts.
chmod 700 "$BACKUP_ROOT" "$DEST"

# A run that dies halfway leaves a directory that looks like a snapshot but restores
# to nothing. Take it away rather than let it sit in the retention window pretending.
cleanup_partial() {
    if [ -n "${COMPLETED:-}" ]; then return; fi
    echo "backup: failed — removing the partial snapshot at $DEST" >&2
    rm -rf "$DEST"
}
trap cleanup_partial EXIT

echo "==> snapshot $STAMP"

# --- database ---------------------------------------------------------------
# --archive to stdout rather than a directory inside the container: nothing is written
# to the container's writable layer, so a large database cannot fill it.
echo "--> mongodump ($MONGO_DB)"
compose exec -T mongodb sh -c '
    mongodump \
        --username "$MONGO_INITDB_ROOT_USERNAME" \
        --password "$MONGO_INITDB_ROOT_PASSWORD" \
        --authenticationDatabase admin \
        --db "$1" --archive --gzip --quiet
' _ "$MONGO_DB" > "$DEST/mongo.archive.gz"

[ -s "$DEST/mongo.archive.gz" ] || die "mongodump produced an empty archive"
gzip -t "$DEST/mongo.archive.gz" || die "the mongo archive is corrupt"

# --- media bucket -----------------------------------------------------------
# --volumes-from picks up whatever the minio service mounts, so this keeps working if
# the volume is ever renamed or the compose project prefix changes. tar is not in the
# minio image, hence the helper container.
echo "--> media bucket"
docker run --rm --volumes-from "$MINIO_CID" alpine:3 \
    tar -czf - -C /data . > "$DEST/minio.tar.gz"

[ -s "$DEST/minio.tar.gz" ] || die "the media archive is empty"
tar -tzf "$DEST/minio.tar.gz" > /dev/null || die "the media archive is corrupt"

# --- manifest ---------------------------------------------------------------
# Restoring needs to know which database name the archive holds; the rest is here so
# a snapshot found on a disk months later can be identified without opening it.
cat > "$DEST/manifest.txt" <<EOF
created_utc   $(date -u +%Y-%m-%dT%H:%M:%SZ)
host          $(hostname)
mongo_db      $MONGO_DB
mongo_image   $(docker inspect --format '{{.Config.Image}}' "$MONGO_CID")
minio_image   $(docker inspect --format '{{.Config.Image}}' "$MINIO_CID")
git_commit    $(git -C "$REPO_ROOT" rev-parse --short HEAD 2>/dev/null || echo unknown)
EOF

COMPLETED=1
chmod 600 "$DEST"/*

echo "--> $(du -sh "$DEST" | cut -f1) in $DEST"
ls -lh "$DEST" | tail -n +2 | awk '{printf "    %-20s %s\n", $9, $5}'

# --- retention --------------------------------------------------------------
if [ "$RETENTION_DAYS" -gt 0 ]; then
    # -mtime +N is "older than N days"; only directories this script names are matched,
    # so pointing BACKUP_ROOT at a shared directory cannot delete anything else.
    PRUNED="$(find "$BACKUP_ROOT" -maxdepth 1 -type d -name '20*-*Z' -mtime "+$RETENTION_DAYS" -print -exec rm -rf {} + | wc -l | tr -d ' ')"
    if [ "$PRUNED" -gt 0 ]; then
        echo "==> pruned $PRUNED snapshot(s) older than $RETENTION_DAYS days"
    fi
fi

echo "==> done"
