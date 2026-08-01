# Restore drill report

## 2026-07-24

- Environment: local Docker Desktop 28.5.1.
- Source baseline: `9e750e9` on `feat/backup-restore`.
- PostgreSQL image: `postgres:16-alpine`.
- Backup engine: `restic/restic:0.18.1`.
- Backup format: PostgreSQL custom archive streamed into an encrypted Restic
  repository.
- Restore target: a new isolated PostgreSQL container.
- Verification: all 18 production migration scripts applied, restored
  `final_assessments` table readable, and branch marker `RESTORE_DRILL`
  recovered.
- Result: passed.
- Measured drill duration: approximately 10 seconds, within the RTO target of
  four hours.

The containers and encrypted Docker volume were removed automatically after
the drill.
