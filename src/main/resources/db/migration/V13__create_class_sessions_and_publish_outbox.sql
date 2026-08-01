CREATE TABLE class_sessions (
    id UUID PRIMARY KEY,
    schedule_week_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    coach_id UUID,
    plan_code VARCHAR(50) NOT NULL,
    capacity INTEGER NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_class_sessions_schedule_week
        FOREIGN KEY (schedule_week_id) REFERENCES schedule_weeks (id) ON DELETE RESTRICT,
    CONSTRAINT fk_class_sessions_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT,
    CONSTRAINT fk_class_sessions_coach
        FOREIGN KEY (coach_id) REFERENCES coaches (id) ON DELETE RESTRICT,
    CONSTRAINT chk_class_sessions_capacity CHECK (capacity > 0),
    CONSTRAINT chk_class_sessions_one_hour
        CHECK (ends_at = starts_at + INTERVAL '1 hour'),
    CONSTRAINT chk_class_sessions_status
        CHECK (status IN ('DRAFT', 'PUBLISHED', 'IN_PROGRESS', 'CLOSED'))
);

CREATE INDEX idx_class_sessions_week_slot
    ON class_sessions (schedule_week_id, starts_at, plan_code);

CREATE UNIQUE INDEX uq_class_sessions_coach_slot
    ON class_sessions (coach_id, starts_at)
    WHERE coach_id IS NOT NULL AND status <> 'CLOSED';

ALTER TABLE bookings
    ADD COLUMN class_session_id UUID,
    ADD CONSTRAINT fk_bookings_class_session
        FOREIGN KEY (class_session_id) REFERENCES class_sessions (id) ON DELETE RESTRICT;

CREATE INDEX idx_bookings_class_session
    ON bookings (class_session_id, status);

CREATE TABLE schedule_publish_requests (
    id UUID PRIMARY KEY,
    schedule_week_id UUID NOT NULL,
    idempotency_key VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_publish_requests_schedule_week
        FOREIGN KEY (schedule_week_id) REFERENCES schedule_weeks (id) ON DELETE RESTRICT,
    CONSTRAINT uq_publish_requests_week_key
        UNIQUE (schedule_week_id, idempotency_key)
);

CREATE TABLE outbox_events (
    id UUID PRIMARY KEY,
    event_key VARCHAR(150) NOT NULL UNIQUE,
    event_type VARCHAR(100) NOT NULL,
    aggregate_type VARCHAR(100) NOT NULL,
    aggregate_id UUID NOT NULL,
    payload JSONB NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    attempts INTEGER NOT NULL DEFAULT 0,
    available_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    sent_at TIMESTAMPTZ,
    last_error VARCHAR(1000),
    CONSTRAINT chk_outbox_status
        CHECK (status IN ('PENDING', 'PROCESSING', 'SENT', 'FAILED')),
    CONSTRAINT chk_outbox_attempts CHECK (attempts >= 0)
);

CREATE INDEX idx_outbox_events_delivery
    ON outbox_events (status, available_at, created_at);
