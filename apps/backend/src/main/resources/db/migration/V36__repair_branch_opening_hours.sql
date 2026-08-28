ALTER TABLE branch_operation_settings
    DROP CONSTRAINT IF EXISTS chk_branch_opening_time;

UPDATE branch_operation_settings
SET opening_start = '05:00',
    opening_end = '22:00',
    updated_at = NOW()
WHERE opening_start IS NULL
   OR opening_end IS NULL
   OR opening_start >= opening_end;

ALTER TABLE branch_operation_settings
    ADD CONSTRAINT chk_branch_opening_time CHECK (
        opening_start IS NOT NULL
        AND opening_end IS NOT NULL
        AND opening_start < opening_end
    );
