#!/usr/bin/env bash
#
# Restore a snapshot taken by backup.sh. This DESTROYS the current database and media
# bucket and replaces them with the snapshot's.
#
# Unless told otherwise it snapshots the current state first, into
# backups/pre-restore/. Restoring the wrong directory is the likeliest way to use this
# script badly, and without that snapshot it is not recoverable.
#
# Usage:  ./scripts/restore.sh backups/2026-08-20T18-31-27Z [--yes] [--skip-pre-backup]
# Env:    COMPOSE_FILE   compose file to read the stack from (default: docker-compose.prod.yml)

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
compose() { docker compose -f "$COMPOSE_FILE" "$@"; }
die() { echo "restore: $*" >&2; exit 1; }

SNAPSHOT=""
ASSUME_YES=""
SKIP_PRE_BACKUP=""
for arg in "$@"; do
    case "$arg" in
        --yes)              ASSUME_YES=1 ;;
        --skip-pre-backup)  SKIP_PRE_BACKUP=1 ;;
        -*)                 die "unknown option $arg" ;;
        *)                  SNAPSHOT="$arg" ;;
    esac
done

[ -n "$SNAPSHOT" ] || die "usage: $0 <snapshot-directory> [--yes] [--skip-pre-backup]"
[ -d "$SNAPSHOT" ] || die "no such directory: $SNAPSHOT"
[ -f "$SNAPSHOT/mongo.archive.gz" ] || die "$SNAPSHOT has no mongo.archive.gz"
[ -f "$SNAPSHOT/minio.tar.gz" ]     || die "$SNAPSHOT has no minio.tar.gz"

# Refuse a corrupt snapshot before anything is dropped, not halfway through.
gzip -t "$SNAPSHOT/mongo.archive.gz" || die "the mongo archive is corrupt"
tar -tzf "$SNAPSHOT/minio.tar.gz" > /dev/null || die "the media archive is corrupt"

[ -f .env ] || die "no .env in $REPO_ROOT"
MONGO_DB="$(grep -E '^MONGO_DB=' .env | head -1 | cut -d= -f2- | tr -d '"'"'"'')"
[ -n "$MONGO_DB" ] || die "MONGO_DB is not set in .env"

# The snapshot records the database it was taken from. Restoring it into a differently
# named one silently produces an empty application, so remap explicitly instead.
SNAPSHOT_DB="$(awk '/^mongo_db/ {print $2}' "$SNAPSHOT/manifest.txt" 2>/dev/null || true)"
SNAPSHOT_DB="${SNAPSHOT_DB:-$MONGO_DB}"

echo "About to replace the live data of this stack:"
echo "    compose file   $COMPOSE_FILE"
echo "    snapshot       $SNAPSHOT"
[ -f "$SNAPSHOT/manifest.txt" ] && sed 's/^/    /' "$SNAPSHOT/manifest.txt"
echo "    into database  $MONGO_DB${SNAPSHOT_DB:+  (snapshot holds: $SNAPSHOT_DB)}"
echo
echo "The current database and media bucket will be DROPPED."

if [ -z "$ASSUME_YES" ]; then
    printf 'Type the word restore to continue: '
    read -r reply
    [ "$reply" = "restore" ] || die "aborted"
fi

if [ -z "$SKIP_PRE_BACKUP" ]; then
    echo "==> snapshotting the current state first"
    RETENTION_DAYS=0 "$REPO_ROOT/scripts/backup.sh" "$REPO_ROOT/backups/pre-restore"
fi

# Stop everything that writes. Mongo and MinIO stay up for now; the application must
# not be issuing requests against a half-restored database.
echo "==> stopping the application"
compose stop frontend backend

# --- database ---------------------------------------------------------------
echo "==> restoring the database"
compose exec -T mongodb sh -c '
    mongorestore \
        --username "$MONGO_INITDB_ROOT_USERNAME" \
        --password "$MONGO_INITDB_ROOT_PASSWORD" \
        --authenticationDatabase admin \
        --archive --gzip --drop --quiet \
        --nsFrom "$1.*" --nsTo "$2.*"
' _ "$SNAPSHOT_DB" "$MONGO_DB" < "$SNAPSHOT/mongo.archive.gz"

# --- media bucket -----------------------------------------------------------
# MinIO caches object metadata, so replacing files under a running server leaves it
# serving entries for objects that are no longer there. Stop it for the swap.
echo "==> restoring the media bucket"
MINIO_CID="$(compose ps -q minio)"
[ -n "$MINIO_CID" ] || die "the minio service is not running"
compose stop minio

docker run --rm --volumes-from "$MINIO_CID" -i alpine:3 sh -c '
    set -e
    find /data -mindepth 1 -maxdepth 1 -exec rm -rf {} +
    tar -xzf - -C /data
' < "$SNAPSHOT/minio.tar.gz"

compose start minio

# --- back up ----------------------------------------------------------------
echo "==> starting the application"
compose start backend frontend

echo "==> done — restored from $SNAPSHOT"
echo "    Check the app before assuming success; if this was the wrong snapshot, the"
echo "    state you just replaced is in backups/pre-restore/."
