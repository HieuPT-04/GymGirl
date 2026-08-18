CREATE TABLE schedule_weeks (
    id UUID PRIMARY KEY,
    branch_id UUID NOT NULL,
    week_start DATE NOT NULL,
    status VARCHAR(40) NOT NULL,
    published_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_schedule_weeks_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT,
    CONSTRAINT uq_schedule_weeks_branch_start
        UNIQUE (branch_id, week_start),
    CONSTRAINT chk_schedule_weeks_monday
        CHECK (EXTRACT(ISODOW FROM week_start) = 1),
    CONSTRAINT chk_schedule_weeks_status
        CHECK (status IN (
            'PLANNED',
            'PT_AVAILABILITY_OPEN',
            'PREPARING_CUSTOMER_BOOKING',
            'CUSTOMER_BOOKING_OPEN',
            'SCHEDULING',
            'PUBLISHED',
            'IN_PROGRESS',
            'COMPLETED'
        ))
);

CREATE INDEX idx_schedule_weeks_branch_status
    ON schedule_weeks (branch_id, status);
