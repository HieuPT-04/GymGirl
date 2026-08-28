UPDATE branch_operation_settings
SET opening_start = '05:00',
    opening_end = '22:00',
    updated_at = NOW()
WHERE opening_start IS NULL
   OR opening_end IS NULL
   OR opening_start >= opening_end;
