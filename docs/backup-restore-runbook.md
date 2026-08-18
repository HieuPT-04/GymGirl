# PostgreSQL backup and restore runbook

## Objectives

- RPO: at most 24 hours, using one automatic backup every day at 02:15.
- RTO: at most 4 hours from incident declaration to application verification.
- Retention: 30 daily snapshots by default; the script only accepts 14–30 days.
- Storage: a Restic repository outside the application/database server.
- Encryption: Restic encrypts repository contents and metadata.

## Prerequisites

Install PostgreSQL client tools matching PostgreSQL 16 and Restic. Create a
dedicated operating-system account with read access to the password file and
network access to PostgreSQL plus the remote repository.

Configure `/etc/gym-girl/backup.env` with mode `0600`:

```bash
export PGHOST=db.internal
export PGPORT=5432
export PGUSER=gym_girl_backup
export PGDATABASE=women_gym
export PGPASSWORD='<database password>'
export RESTIC_REPOSITORY='s3:s3.example.com/gym-girl-production'
export RESTIC_PASSWORD_FILE='/etc/gym-girl/restic-password'
export AWS_ACCESS_KEY_ID='<repository key>'
export AWS_SECRET_ACCESS_KEY='<repository secret>'
export BACKUP_RETENTION_DAYS=30
```

Initialize the remote repository once with `restic init`, then install
`infrastructure/ops/backup/crontab.example` as
`/etc/cron.d/gym-girl-backup`. Alert when the
job has no successful completion for 26 hours. Never store this environment
file, the Restic password or cloud credentials in Git.

## Manual backup

```bash
sudo -u gym-girl-backup bash -c \
  '. /etc/gym-girl/backup.env && /opt/gym-girl/infrastructure/ops/backup/backup.sh'
```

Confirm the new snapshot with `restic snapshots --tag gym-girl`. The backup
script rejects local repositories unless `ALLOW_LOCAL_BACKUP_REPOSITORY=true`,
which is reserved for isolated drills.

## Restore procedure

1. Declare the incident, record its start time, stop application writes and
   choose the required snapshot.
2. Create an empty recovery database. Never restore directly over the source.
3. Load the backup environment and set:

   ```bash
   export RESTORE_SNAPSHOT_ID=latest
   export RESTORE_DATABASE=women_gym_recovery
   export RESTORE_CONFIRM_DATABASE=women_gym_recovery
   ```

4. Run `infrastructure/ops/backup/restore.sh`.
5. Verify Flyway history, branch/customer/package counts and a read-only
   application smoke test against the recovery database.
6. Point the application at the recovery database only after approval, then
   monitor API errors, scheduler failures and notification failures.
7. Record actual RPO/RTO, snapshot ID, operator, checks and any remediation.

`RESTORE_CONFIRM_DATABASE` must exactly match the target and the script refuses
to restore when the target equals the configured source database.

## Periodic restore drill

Run at least monthly and after migration or backup-tool changes:

```bash
./infrastructure/ops/backup/restore-drill.sh
```

The drill starts isolated source and restore PostgreSQL containers, applies all
production migrations, inserts a marker, creates an encrypted Restic snapshot,
restores it into a clean database and verifies both the schema and marker.
Containers and temporary backup data are deleted after the check.

Record the date, commit SHA, duration and result in the operational ticket.
