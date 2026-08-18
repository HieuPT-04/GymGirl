CREATE TABLE session_ledgers (
    id UUID PRIMARY KEY,
    class_session_id UUID NOT NULL,
    booking_id UUID NOT NULL UNIQUE,
    customer_package_id UUID NOT NULL,
    status VARCHAR(20) NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL,
    reversed_at TIMESTAMPTZ,
    CONSTRAINT fk_session_ledgers_session
        FOREIGN KEY (class_session_id) REFERENCES class_sessions (id) ON DELETE RESTRICT,
    CONSTRAINT fk_session_ledgers_booking
        FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE RESTRICT,
    CONSTRAINT fk_session_ledgers_package
        FOREIGN KEY (customer_package_id)
            REFERENCES customer_packages (id) ON DELETE RESTRICT,
    CONSTRAINT chk_session_ledgers_status
        CHECK (status IN ('APPLIED', 'REVERSED')),
    CONSTRAINT chk_session_ledgers_reversed_at
        CHECK (
            (status = 'APPLIED' AND reversed_at IS NULL)
            OR (status = 'REVERSED' AND reversed_at IS NOT NULL)
        )
);

CREATE INDEX idx_session_ledgers_session_status
    ON session_ledgers (class_session_id, status);

CREATE TABLE class_close_requests (
    id UUID PRIMARY KEY,
    class_session_id UUID NOT NULL UNIQUE,
    idempotency_key VARCHAR(100) NOT NULL,
    completed_count INTEGER NOT NULL,
    no_show_count INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_class_close_requests_session
        FOREIGN KEY (class_session_id) REFERENCES class_sessions (id) ON DELETE RESTRICT,
    CONSTRAINT uq_class_close_requests_key
        UNIQUE (class_session_id, idempotency_key),
    CONSTRAINT chk_class_close_requests_counts
        CHECK (completed_count >= 0 AND no_show_count >= 0)
);
