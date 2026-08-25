ALTER TABLE bookings
    DROP CONSTRAINT chk_bookings_status;

ALTER TABLE bookings
    ADD CONSTRAINT chk_bookings_status
        CHECK (status IN (
            'REGISTERED',
            'ASSIGNED',
            'CHECKED_IN',
            'COMPLETED',
            'CANCELLED',
            'NO_SHOW',
            'EXPIRED'
        ));
