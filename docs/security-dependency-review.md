# Security and dependency review

Review date: 2026-07-24

## Controls

- Trivy scans committed dependencies, configuration and secrets on every push,
  pull request and weekly schedule. High or critical findings fail the workflow.
- Trivy is the pull-request dependency gate because GitHub Dependency Review
  requires GitHub Advanced Security, which is not enabled for this repository.
- Dependabot checks Maven, npm and GitHub Actions dependencies every week.

## Dependency decisions

`versions:display-dependency-updates` was reviewed with snapshots disabled.

- PostgreSQL JDBC was updated from the Spring Boot managed `42.7.11` to the
  compatible patch release `42.7.13`.
- Spring Boot 4, Flyway 13 and Testcontainers 2 were not adopted because they are
  major upgrades and require a dedicated migration task.
- MapStruct `1.7.0.Beta2` was not adopted because it is a beta release.
- Other Spring-managed transitive upgrades remain controlled by the Spring Boot
  dependency management BOM instead of being overridden individually.

Verification command:

```bash
cd apps/backend
./mvnw --no-transfer-progress versions:display-dependency-updates \
  -DallowSnapshots=false
```
