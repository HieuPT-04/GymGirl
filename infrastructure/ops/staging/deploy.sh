#!/usr/bin/env bash

set -Eeuo pipefail

readonly PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
readonly BACKEND_DIR="${PROJECT_ROOT}/apps/backend"
readonly COMPOSE_FILE="${PROJECT_ROOT}/infrastructure/compose.staging.yml"
readonly ENV_FILE="${STAGING_ENV_FILE:-${PROJECT_ROOT}/.env.staging}"

if [[ ! -f "${ENV_FILE}" ]]; then
    echo "Missing ${ENV_FILE}; run infrastructure/ops/staging/generate-env.sh first" >&2
    exit 1
fi

cd "${BACKEND_DIR}"
./mvnw --batch-mode --no-transfer-progress -DskipTests package
docker compose \
    --env-file "${ENV_FILE}" \
    -f "${COMPOSE_FILE}" \
    up --detach --build
