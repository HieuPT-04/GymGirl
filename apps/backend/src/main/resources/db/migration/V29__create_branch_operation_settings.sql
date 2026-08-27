CREATE TABLE IF NOT EXISTS branch_operation_settings (
    branch_id UUID PRIMARY KEY REFERENCES gym_branches(id),
    publish_day_offset INTEGER NOT NULL DEFAULT -1,
    publish_start_time TIME NOT NULL DEFAULT '18:00',
    publish_end_time TIME NOT NULL DEFAULT '22:00',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_branch_publish_time CHECK (publish_start_time < publish_end_time)
);
