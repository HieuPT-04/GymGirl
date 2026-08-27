CREATE TABLE booking_create_requests (
    id UUID PRIMARY KEY,
    customer_id UUID NOT NULL,
    booking_id UUID NOT NULL,
    idempotency_key VARCHAR(100) NOT NULL,
    target_starts_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_booking_create_requests_customer
        FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT,
    CONSTRAINT fk_booking_create_requests_booking
        FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE RESTRICT,
    CONSTRAINT uq_booking_create_requests_customer_key
        UNIQUE (customer_id, idempotency_key)
);

CREATE TABLE supplemental_class_create_requests (
    id UUID PRIMARY KEY,
    schedule_week_id UUID NOT NULL,
    class_session_id UUID NOT NULL,
    idempotency_key VARCHAR(100) NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    coach_id UUID NOT NULL,
    plan_code VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_supplemental_create_requests_week
        FOREIGN KEY (schedule_week_id) REFERENCES schedule_weeks (id) ON DELETE RESTRICT,
    CONSTRAINT fk_supplemental_create_requests_session
        FOREIGN KEY (class_session_id) REFERENCES class_sessions (id) ON DELETE RESTRICT,
    CONSTRAINT fk_supplemental_create_requests_coach
        FOREIGN KEY (coach_id) REFERENCES coaches (id) ON DELETE RESTRICT,
    CONSTRAINT uq_supplemental_create_requests_week_key
        UNIQUE (schedule_week_id, idempotency_key)
);
