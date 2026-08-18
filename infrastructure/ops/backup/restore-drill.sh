#!/usr/bin/env bash

set -Eeuo pipefail

readonly PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
readonly POSTGRES_IMAGE="${POSTGRES_IMAGE:-postgres:16-alpine}"
readonly RESTIC_IMAGE="${RESTIC_IMAGE:-restic/restic:0.18.1}"
readonly DRILL_ID="gym-girl-restore-drill-$$"
readonly SOURCE_CONTAINER="${DRILL_ID}-source"
readonly RESTORE_CONTAINER="${DRILL_ID}-restore"
readonly RESTIC_VOLUME="${DRILL_ID}-repository"
readonly DATABASE_NAME="women_gym"
readonly DATABASE_PASSWORD="restore-drill-only"
readonly MARKER_ID="00000000-0000-0000-0000-000000009999"

cleanup() {
    docker rm -f "${SOURCE_CONTAINER}" "${RESTORE_CONTAINER}" >/dev/null 2>&1 || true
    docker volume rm -f "${RESTIC_VOLUME}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

wait_for_postgres() {
    local container="$1"
    for _ in {1..30}; do
        if docker exec "${container}" pg_isready -U postgres -d "${DATABASE_NAME}" \
            >/dev/null 2>&1; then
            return
        fi
        sleep 1
    done
    echo "PostgreSQL did not become ready: ${container}" >&2
    exit 1
}

start_postgres() {
    local container="$1"
    docker run --detach \
        --name "${container}" \
        --env POSTGRES_PASSWORD="${DATABASE_PASSWORD}" \
        --env POSTGRES_DB="${DATABASE_NAME}" \
        "${POSTGRES_IMAGE}" >/dev/null
    wait_for_postgres "${container}"
}

command -v docker >/dev/null 2>&1 || {
    echo "Required command not found: docker" >&2
    exit 1
}

docker volume create "${RESTIC_VOLUME}" >/dev/null

echo "1/5 Starting isolated source database"
start_postgres "${SOURCE_CONTAINER}"

echo "2/5 Applying migrations and inserting verification marker"
while IFS= read -r migration; do
    docker exec -i "${SOURCE_CONTAINER}" \
        psql --set=ON_ERROR_STOP=1 -U postgres -d "${DATABASE_NAME}" \
        <"${migration}" >/dev/null
done < <(find "${PROJECT_ROOT}/apps/backend/src/main/resources/db/migration" \
    -type f -name 'V*.sql' | sort -V)

docker exec -i "${SOURCE_CONTAINER}" \
    psql --set=ON_ERROR_STOP=1 -U postgres -d "${DATABASE_NAME}" >/dev/null <<SQL
INSERT INTO gym_branches (id, code, name)
VALUES ('${MARKER_ID}', 'RESTORE_DRILL', 'Restore drill marker');
SQL

echo "3/5 Creating encrypted restic backup"
docker run --rm \
    --volume "${RESTIC_VOLUME}:/repository" \
    --env RESTIC_REPOSITORY=/repository \
    --env RESTIC_PASSWORD=restore-drill-restic-password \
    "${RESTIC_IMAGE}" init >/dev/null

docker exec "${SOURCE_CONTAINER}" \
    pg_dump -U postgres -d "${DATABASE_NAME}" -Fc \
    | docker run --rm --interactive \
        --volume "${RESTIC_VOLUME}:/repository" \
        --env RESTIC_REPOSITORY=/repository \
        --env RESTIC_PASSWORD=restore-drill-restic-password \
        "${RESTIC_IMAGE}" backup \
        --stdin \
        --stdin-filename=women_gym.dump \
        --tag gym-girl \
        --tag restore-drill >/dev/null

echo "4/5 Restoring into a clean database"
start_postgres "${RESTORE_CONTAINER}"
docker run --rm \
    --volume "${RESTIC_VOLUME}:/repository" \
    --env RESTIC_REPOSITORY=/repository \
    --env RESTIC_PASSWORD=restore-drill-restic-password \
    "${RESTIC_IMAGE}" dump latest women_gym.dump \
    | docker exec -i "${RESTORE_CONTAINER}" \
        pg_restore --exit-on-error --no-owner --no-acl \
        -U postgres -d "${DATABASE_NAME}"

echo "5/5 Verifying restored schema and marker"
restored_marker="$(
    docker exec "${RESTORE_CONTAINER}" \
        psql -At -U postgres -d "${DATABASE_NAME}" \
        -c "SELECT code FROM gym_branches WHERE id = '${MARKER_ID}'"
)"
restored_migrations="$(
    docker exec "${RESTORE_CONTAINER}" \
        psql -At -U postgres -d "${DATABASE_NAME}" \
        -c "SELECT COUNT(*) FROM final_assessments"
)"

if [[ "${restored_marker}" != "RESTORE_DRILL" || "${restored_migrations}" != "0" ]]; then
    echo "Restore verification failed" >&2
    exit 1
fi

echo "Restore drill passed: schema and verification marker recovered"
