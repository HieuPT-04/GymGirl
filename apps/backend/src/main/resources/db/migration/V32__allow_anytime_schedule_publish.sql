ALTER TABLE branch_operation_settings
    ADD COLUMN IF NOT EXISTS publish_anytime BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE branch_operation_settings
    ALTER COLUMN publish_day_offset DROP NOT NULL,
    ALTER COLUMN publish_start_time DROP NOT NULL,
    ALTER COLUMN publish_end_time DROP NOT NULL;

ALTER TABLE branch_operation_settings
    DROP CONSTRAINT IF EXISTS chk_branch_publish_time;

ALTER TABLE branch_operation_settings
    ADD CONSTRAINT chk_branch_publish_time CHECK (
        publish_anytime = TRUE
        OR (
            publish_day_offset IS NOT NULL
            AND publish_start_time IS NOT NULL
            AND publish_end_time IS NOT NULL
            AND publish_start_time < publish_end_time
        )
    );
