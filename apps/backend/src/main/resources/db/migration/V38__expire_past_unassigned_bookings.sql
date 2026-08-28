UPDATE bookings
SET status = 'EXPIRED',
    updated_at = NOW()
WHERE status = 'REGISTERED'
  AND class_session_id IS NULL
  AND ends_at <= NOW();
