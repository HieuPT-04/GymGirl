#!/usr/bin/env bash

set -Eeuo pipefail

readonly PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
readonly ENV_FILE="${STAGING_ENV_FILE:-${PROJECT_ROOT}/.env.staging}"

if [[ ! -f "${ENV_FILE}" ]]; then
    echo "Missing ${ENV_FILE}; run ops/staging/generate-env.sh first" >&2
    exit 1
fi

cd "${PROJECT_ROOT}"
./mvnw --batch-mode --no-transfer-progress -DskipTests package
docker compose \
    --env-file "${ENV_FILE}" \
    -f compose.staging.yml \
    up --detach --build
