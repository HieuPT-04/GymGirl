ALTER TABLE coach_availabilities
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

UPDATE coach_availabilities
SET updated_at = created_at;

ALTER TABLE coach_availabilities
    ALTER COLUMN updated_at SET NOT NULL;
