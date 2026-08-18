# Staging runbook

Staging uses the production Spring profile plus the isolated `staging` profile.
There is intentionally no `application-staging.yml`. Environment variables are
the only source for database credentials, JWT secret, CORS origin and the demo
OTP.

## Deploy

```bash
./infrastructure/ops/staging/generate-env.sh
./infrastructure/ops/staging/deploy.sh
```

The generated `.env.staging` is mode `0600` and ignored by Git. The deploy
script packages the verified JAR and starts three isolated services under the
Compose project `gym-girl-staging`:

- PostgreSQL 16 with its own volume and no published database port.
- Spring Boot as a non-root user with `prod,staging`.
- Caddy exposing HTTPS on `https://localhost:8443`.

Caddy uses an internal certificate for local staging. A shared staging server
must replace `localhost` with its DNS name so Caddy can obtain a publicly
trusted certificate.

## Intentional demo data

The separate repeatable migration `db/staging-migration` creates one branch and
three accounts:

| Client | Phone | Role |
| --- | --- | --- |
| Admin Web | `0900000000` | `ADMIN` |
| Mobile USER | `0901111111` | `USER` |
| Mobile PT | `0902222222` | `PT` |

The OTP is read from `STAGING_OTP_CODE` and is never returned by the API.
Production does not load this provider or the staging seed.

## Acceptance

```bash
./infrastructure/ops/staging/smoke-test.sh
./infrastructure/ops/backup/restore-drill.sh
cd apps/backend && ./mvnw verify
```

The smoke test waits for readiness, validates HTTPS, the configured CORS
origin, disabled Swagger and OTP/JWT login plus `/me` for all three clients.
`CompleteGymFlowE2ETest` runs with `prod,staging` and covers the complete
Admin → USER → Admin → PT → Admin business flow against one PostgreSQL
database.

Inspect or remove the environment:

```bash
docker compose --env-file .env.staging -f infrastructure/compose.staging.yml ps
docker compose --env-file .env.staging -f infrastructure/compose.staging.yml logs
docker compose --env-file .env.staging -f infrastructure/compose.staging.yml down
```

Do not use `--volumes` unless staging data is intentionally being discarded.
