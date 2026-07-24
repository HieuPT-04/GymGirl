#!/usr/bin/env bash

set -Eeuo pipefail

readonly ARCHIVE_NAME="${BACKUP_ARCHIVE_NAME:-women_gym.dump}"
readonly RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

require_variable() {
    local name="$1"
    if [[ -z "${!name:-}" ]]; then
        echo "Missing required environment variable: ${name}" >&2
        exit 1
    fi
}

for command_name in pg_dump restic; do
    command -v "${command_name}" >/dev/null 2>&1 || {
        echo "Required command not found: ${command_name}" >&2
        exit 1
    }
done

for variable_name in \
    PGHOST PGUSER PGDATABASE PGPASSWORD \
    RESTIC_REPOSITORY RESTIC_PASSWORD_FILE; do
    require_variable "${variable_name}"
done

if ! [[ "${RETENTION_DAYS}" =~ ^[0-9]+$ ]] \
    || ((RETENTION_DAYS < 14 || RETENTION_DAYS > 30)); then
    echo "BACKUP_RETENTION_DAYS must be between 14 and 30" >&2
    exit 1
fi

if [[ "${ALLOW_LOCAL_BACKUP_REPOSITORY:-false}" != "true" ]] \
    && [[ "${RESTIC_REPOSITORY}" != s3:* ]] \
    && [[ "${RESTIC_REPOSITORY}" != sftp:* ]] \
    && [[ "${RESTIC_REPOSITORY}" != rest:* ]] \
    && [[ "${RESTIC_REPOSITORY}" != azure:* ]] \
    && [[ "${RESTIC_REPOSITORY}" != gs:* ]] \
    && [[ "${RESTIC_REPOSITORY}" != b2:* ]] \
    && [[ "${RESTIC_REPOSITORY}" != rclone:* ]]; then
    echo "RESTIC_REPOSITORY must be off-server; local repositories are drill-only" >&2
    exit 1
fi

echo "Starting encrypted PostgreSQL backup"
pg_dump \
    --format=custom \
    --no-owner \
    --no-acl \
    --dbname="${PGDATABASE}" \
    | restic backup \
        --stdin \
        --stdin-filename="${ARCHIVE_NAME}" \
        --tag=gym-girl \
        --tag=postgresql

restic forget \
    --tag=gym-girl \
    --keep-daily="${RETENTION_DAYS}" \
    --prune

echo "Backup completed and retention applied"
