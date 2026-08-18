#!/usr/bin/env bash

set -Eeuo pipefail

readonly SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../../.." && pwd)"
readonly OUTPUT_FILE="${1:-${PROJECT_ROOT}/.env.staging}"

if [[ -e "${OUTPUT_FILE}" ]]; then
    echo "Refusing to overwrite existing ${OUTPUT_FILE}" >&2
    exit 1
fi

command -v openssl >/dev/null 2>&1 || {
    echo "Required command not found: openssl" >&2
    exit 1
}

database_password="$(openssl rand -base64 32 | tr -d '\n')"
jwt_secret="$(openssl rand -base64 64 | tr -d '\n')"

{
    printf 'STAGING_DB_PASSWORD=%s\n' "${database_password}"
    printf 'STAGING_JWT_SECRET=%s\n' "${jwt_secret}"
    printf 'STAGING_CORS_ORIGIN=https://admin.gym-girl.local\n'
    printf 'STAGING_OTP_CODE=123456\n'
    printf 'STAGING_HTTPS_PORT=8443\n'
} >"${OUTPUT_FILE}"

chmod 600 "${OUTPUT_FILE}"
echo "Created ${OUTPUT_FILE} with mode 0600"
