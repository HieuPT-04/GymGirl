ALTER TABLE branch_operation_settings
    ADD COLUMN IF NOT EXISTS opening_start TIME NOT NULL DEFAULT '05:00',
    ADD COLUMN IF NOT EXISTS opening_end TIME NOT NULL DEFAULT '22:00';

ALTER TABLE branch_operation_settings
    ADD CONSTRAINT chk_branch_opening_time CHECK (opening_start < opening_end);
