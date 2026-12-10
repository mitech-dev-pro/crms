#!/usr/bin/env bash
# Nightly backup: the database AND the attachments folder, together, so they match.
# Keeps the last 14 days locally. Copy the backup folder off the server too (another
# machine, a NAS, or cloud storage): a backup on the same disk doesn't survive that disk.
#
# Usage (from cron, e.g. every night at 01:30):
#   30 1 * * *  /opt/changehub/scripts/backup.sh >> /var/log/changehub-backup.log 2>&1
#
# Settings, from the environment or the defaults below:
#   BACKUP_DIR   where backups go                     (default /var/backups/changehub)
#   DB_NAME      database name                        (default changehub)
#   UPLOAD_DIR   the API's attachments folder          (default /opt/changehub/backend/uploads)
#   KEEP_DAYS    how many days of backups to keep      (default 14)
# MySQL credentials come from ~/.my.cnf ([mysqldump] user=… password=…) so they never
# appear in the process list. A read-only backup user is enough:
#   GRANT SELECT, SHOW VIEW, TRIGGER, LOCK TABLES ON changehub.* TO 'changehub_backup'@'localhost';
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/changehub}"
DB_NAME="${DB_NAME:-changehub}"
UPLOAD_DIR="${UPLOAD_DIR:-/opt/changehub/backend/uploads}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
TARGET="$BACKUP_DIR/$STAMP"

mkdir -p "$TARGET"
chmod 700 "$BACKUP_DIR"

echo "[$(date -Is)] backing up $DB_NAME and $UPLOAD_DIR to $TARGET"

# --single-transaction: a consistent snapshot without locking the app out.
mysqldump --single-transaction --routines --triggers "$DB_NAME" | gzip > "$TARGET/database.sql.gz"
tar -czf "$TARGET/uploads.tar.gz" -C "$(dirname "$UPLOAD_DIR")" "$(basename "$UPLOAD_DIR")"

# Checksums, so a restore can tell if a file got damaged on the way.
(cd "$TARGET" && sha256sum database.sql.gz uploads.tar.gz > SHA256SUMS)

# Quick sanity check: both archives open.
gzip -t "$TARGET/database.sql.gz"
tar -tzf "$TARGET/uploads.tar.gz" > /dev/null

find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -mtime +"$KEEP_DAYS" -exec rm -rf {} +

echo "[$(date -Is)] done: $(du -sh "$TARGET" | cut -f1)"

# To restore (on a spare machine first, to practise):
#   cd /var/backups/changehub/<stamp> && sha256sum -c SHA256SUMS
#   gunzip -c database.sql.gz | mysql changehub
#   tar -xzf uploads.tar.gz -C /opt/changehub/backend/
