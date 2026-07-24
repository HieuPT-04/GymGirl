# Staging acceptance report

## 2026-07-24

- Deployment scope: local near-production Docker staging.
- Profiles: `prod,staging`; no staging YAML configuration file.
- Services: PostgreSQL 16, non-root Spring Boot Java 17, Caddy 2.10.
- Isolation: dedicated `gym-girl-staging` Compose project and volumes;
  PostgreSQL local remains independently healthy on port 5433.
- HTTPS: TLS 1.3 through Caddy internal CA on port 8443.
- Secrets: generated locally in ignored `.env.staging` with mode `0600`.
- CORS: configured Admin Web origin accepted.
- Swagger: authenticated request returned 404; no documentation endpoint is
  exposed.
- Demo login: Admin Web, Mobile USER and Mobile PT authenticated via OTP/JWT
  and read `/me` through HTTPS against the same API/database.
- Full E2E: `CompleteGymFlowE2ETest` passed with `prod,staging`, covering
  customer/package/payment, USER booking, Admin scheduling/publish, PT
  attendance/close/final assessment and Admin approval.
- Regression: Maven verify passed all 88 tests.
- Backup: encrypted Restic backup restored into a clean PostgreSQL container;
  schema and verification marker recovered.
- Result: accepted.

The local stack remains available at `https://localhost:8443`. A public
staging deployment still requires infrastructure-specific host, DNS and secret
manager credentials; none are stored in this repository.
