#!/usr/bin/env bash

set -Eeuo pipefail

readonly BASE_URL="${STAGING_BASE_URL:-https://localhost:8443}"
readonly OTP_CODE="${STAGING_OTP_CODE:-123456}"
readonly CORS_ORIGIN="${STAGING_CORS_ORIGIN:-https://admin.gym-girl.local}"

for command_name in curl python3; do
    command -v "${command_name}" >/dev/null 2>&1 || {
        echo "Required command not found: ${command_name}" >&2
        exit 1
    }
done

wait_for_staging() {
    for _ in {1..30}; do
        if curl --fail --silent --insecure \
            "${BASE_URL}/actuator/health/readiness" \
            | python3 -c \
                'import json,sys; sys.exit(json.load(sys.stdin).get("status") != "UP")' \
                2>/dev/null; then
            return
        fi
        sleep 1
    done
    echo "Staging did not become ready at ${BASE_URL}" >&2
    exit 1
}

request_token() {
    local phone="$1"
    local device_id="$2"
    local expected_role="$3"
    local challenge_id
    local access_token

    challenge_id="$(
        curl --fail --silent --show-error --insecure \
            --request POST "${BASE_URL}/auth/otp/request" \
            --header 'Content-Type: application/json' \
            --data "{\"phone\":\"${phone}\",\"deviceId\":\"${device_id}\"}" \
            | python3 -c \
                'import json,sys; print(json.load(sys.stdin)["data"]["challengeId"])'
    )"
    access_token="$(
        curl --fail --silent --show-error --insecure \
            --request POST "${BASE_URL}/auth/otp/verify" \
            --header 'Content-Type: application/json' \
            --data \
            "{\"challengeId\":\"${challenge_id}\",\"code\":\"${OTP_CODE}\",\"deviceId\":\"${device_id}\"}" \
            | python3 -c \
                'import json,sys; print(json.load(sys.stdin)["data"]["accessToken"])'
    )"

    curl --fail --silent --show-error --insecure \
        "${BASE_URL}/me" \
        --header "Authorization: Bearer ${access_token}" \
        | python3 -c \
            'import json,sys; expected=sys.argv[1]; data=json.load(sys.stdin); sys.exit(expected not in data["data"]["roles"])' \
            "${expected_role}"
    printf '%s' "${access_token}"
}

wait_for_staging

cors_headers="$(
    curl --silent --show-error --insecure --include --request OPTIONS \
        "${BASE_URL}/auth/otp/request" \
        --header "Origin: ${CORS_ORIGIN}" \
        --header 'Access-Control-Request-Method: POST'
)"
grep -qi "access-control-allow-origin: ${CORS_ORIGIN}" <<<"${cors_headers}"

admin_token="$(request_token "0900000000" "staging-admin-web" "ADMIN")"
request_token "0901111111" "staging-mobile-user" "USER" >/dev/null
request_token "0902222222" "staging-mobile-pt" "PT" >/dev/null

swagger_status="$(
    curl --silent --insecure --output /dev/null --write-out '%{http_code}' \
        "${BASE_URL}/swagger-ui/index.html" \
        --header "Authorization: Bearer ${admin_token}"
)"
if [[ "${swagger_status}" != "404" ]]; then
    echo "Swagger must be disabled in staging; received ${swagger_status}" >&2
    exit 1
fi

echo "Staging smoke test passed for Admin Web, Mobile USER and Mobile PT"
