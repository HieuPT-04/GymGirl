CREATE TABLE bookings (
    id UUID PRIMARY KEY,
    schedule_week_id UUID NOT NULL,
    customer_id UUID NOT NULL,
    customer_package_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    plan_code VARCHAR(50) NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_bookings_schedule_week
        FOREIGN KEY (schedule_week_id) REFERENCES schedule_weeks (id) ON DELETE RESTRICT,
    CONSTRAINT fk_bookings_customer
        FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT,
    CONSTRAINT fk_bookings_customer_package
        FOREIGN KEY (customer_package_id) REFERENCES customer_packages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_bookings_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT,
    CONSTRAINT chk_bookings_one_hour
        CHECK (ends_at = starts_at + INTERVAL '1 hour'),
    CONSTRAINT chk_bookings_status
        CHECK (status IN (
            'REGISTERED',
            'ASSIGNED',
            'CHECKED_IN',
            'COMPLETED',
            'CANCELLED',
            'NO_SHOW'
        ))
);

CREATE UNIQUE INDEX uq_bookings_customer_active_slot
    ON bookings (customer_id, starts_at)
    WHERE status IN ('REGISTERED', 'ASSIGNED', 'CHECKED_IN', 'COMPLETED');

CREATE INDEX idx_bookings_demand
    ON bookings (schedule_week_id, branch_id, starts_at, plan_code, status);

CREATE INDEX idx_bookings_customer_time
    ON bookings (customer_id, starts_at DESC);
