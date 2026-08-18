#!/usr/bin/env bash

set -Eeuo pipefail

readonly ARCHIVE_NAME="${BACKUP_ARCHIVE_NAME:-women_gym.dump}"
readonly SNAPSHOT_ID="${RESTORE_SNAPSHOT_ID:-latest}"

require_variable() {
    local name="$1"
    if [[ -z "${!name:-}" ]]; then
        echo "Missing required environment variable: ${name}" >&2
        exit 1
    fi
}

for command_name in pg_restore restic; do
    command -v "${command_name}" >/dev/null 2>&1 || {
        echo "Required command not found: ${command_name}" >&2
        exit 1
    }
done

for variable_name in \
    PGHOST PGUSER PGDATABASE PGPASSWORD \
    RESTIC_REPOSITORY RESTIC_PASSWORD_FILE RESTORE_DATABASE \
    RESTORE_CONFIRM_DATABASE; do
    require_variable "${variable_name}"
done

if [[ "${RESTORE_DATABASE}" == "${PGDATABASE}" ]]; then
    echo "Restore target must not be the source database" >&2
    exit 1
fi

if [[ "${RESTORE_CONFIRM_DATABASE}" != "${RESTORE_DATABASE}" ]]; then
    echo "RESTORE_CONFIRM_DATABASE must exactly match RESTORE_DATABASE" >&2
    exit 1
fi

echo "Restoring snapshot ${SNAPSHOT_ID} into ${RESTORE_DATABASE}"
restic dump "${SNAPSHOT_ID}" "${ARCHIVE_NAME}" \
    | pg_restore \
        --exit-on-error \
        --clean \
        --if-exists \
        --no-owner \
        --no-acl \
        --dbname="${RESTORE_DATABASE}"

echo "Restore completed"
