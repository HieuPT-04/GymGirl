CREATE TABLE booking_reschedule_requests (
    id UUID PRIMARY KEY,
    original_booking_id UUID NOT NULL,
    result_booking_id UUID NOT NULL,
    idempotency_key VARCHAR(100) NOT NULL,
    target_starts_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_reschedule_original_booking
        FOREIGN KEY (original_booking_id) REFERENCES bookings (id) ON DELETE RESTRICT,
    CONSTRAINT fk_reschedule_result_booking
        FOREIGN KEY (result_booking_id) REFERENCES bookings (id) ON DELETE RESTRICT,
    CONSTRAINT uq_reschedule_booking_key
        UNIQUE (original_booking_id, idempotency_key)
);
