CREATE TABLE customer_packages (
    id UUID PRIMARY KEY,
    customer_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    package_plan_id UUID NOT NULL,
    plan_code VARCHAR(50) NOT NULL,
    plan_name VARCHAR(150) NOT NULL,
    price_vnd BIGINT NOT NULL,
    capacity INTEGER NOT NULL,
    total_sessions INTEGER NOT NULL,
    completed_sessions INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    request_fingerprint VARCHAR(64) NOT NULL,
    activated_at TIMESTAMPTZ NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_customer_packages_customer
        FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT,
    CONSTRAINT fk_customer_packages_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT,
    CONSTRAINT fk_customer_packages_plan
        FOREIGN KEY (package_plan_id) REFERENCES package_plans (id) ON DELETE RESTRICT,
    CONSTRAINT chk_customer_packages_price
        CHECK (price_vnd > 0),
    CONSTRAINT chk_customer_packages_capacity
        CHECK (capacity > 0),
    CONSTRAINT chk_customer_packages_sessions
        CHECK (
            total_sessions > 0
            AND completed_sessions >= 0
            AND completed_sessions <= total_sessions
        ),
    CONSTRAINT chk_customer_packages_status
        CHECK (
            status IN (
                'ACTIVE',
                'PAUSED',
                'AWAITING_ASSESSMENT',
                'COMPLETED',
                'CANCELLED'
            )
        )
);

CREATE UNIQUE INDEX uq_customer_packages_current
    ON customer_packages (customer_id)
    WHERE status IN ('ACTIVE', 'PAUSED', 'AWAITING_ASSESSMENT');

CREATE INDEX idx_customer_packages_customer_created
    ON customer_packages (customer_id, created_at DESC);

CREATE TABLE payments (
    id UUID PRIMARY KEY,
    customer_id UUID NOT NULL,
    customer_package_id UUID NOT NULL UNIQUE,
    branch_id UUID NOT NULL,
    amount_vnd BIGINT NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL,
    payment_reference VARCHAR(100),
    received_by UUID NOT NULL,
    paid_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_payments_customer
        FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT,
    CONSTRAINT fk_payments_package
        FOREIGN KEY (customer_package_id)
            REFERENCES customer_packages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_payments_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT,
    CONSTRAINT fk_payments_receiver
        FOREIGN KEY (received_by) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT chk_payments_amount
        CHECK (amount_vnd > 0),
    CONSTRAINT chk_payments_method
        CHECK (payment_method IN ('CASH', 'BANK_TRANSFER')),
    CONSTRAINT chk_payments_status
        CHECK (status = 'PAID')
);

CREATE INDEX idx_payments_branch_paid_at
    ON payments (branch_id, paid_at DESC);

CREATE TABLE package_measurements (
    id UUID PRIMARY KEY,
    customer_package_id UUID NOT NULL,
    measurement_type VARCHAR(20) NOT NULL,
    height_cm NUMERIC(6, 2) NOT NULL,
    weight_kg NUMERIC(6, 2) NOT NULL,
    body_fat_percentage NUMERIC(5, 2),
    muscle_mass_kg NUMERIC(6, 2),
    visceral_fat_level NUMERIC(5, 2),
    bust_cm NUMERIC(6, 2),
    waist_cm NUMERIC(6, 2),
    abdomen_cm NUMERIC(6, 2),
    hip_cm NUMERIC(6, 2),
    thigh_cm NUMERIC(6, 2),
    arm_cm NUMERIC(6, 2),
    measured_by UUID NOT NULL,
    measured_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_package_measurements_package
        FOREIGN KEY (customer_package_id)
            REFERENCES customer_packages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_package_measurements_actor
        FOREIGN KEY (measured_by) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT uq_package_measurements_type
        UNIQUE (customer_package_id, measurement_type),
    CONSTRAINT chk_package_measurements_type
        CHECK (measurement_type IN ('INITIAL', 'FINAL')),
    CONSTRAINT chk_package_measurements_required
        CHECK (height_cm > 0 AND weight_kg > 0),
    CONSTRAINT chk_package_measurements_body_fat
        CHECK (
            body_fat_percentage IS NULL
            OR body_fat_percentage BETWEEN 0 AND 100
        ),
    CONSTRAINT chk_package_measurements_positive
        CHECK (
            (muscle_mass_kg IS NULL OR muscle_mass_kg > 0)
            AND (visceral_fat_level IS NULL OR visceral_fat_level >= 0)
            AND (bust_cm IS NULL OR bust_cm > 0)
            AND (waist_cm IS NULL OR waist_cm > 0)
            AND (abdomen_cm IS NULL OR abdomen_cm > 0)
            AND (hip_cm IS NULL OR hip_cm > 0)
            AND (thigh_cm IS NULL OR thigh_cm > 0)
            AND (arm_cm IS NULL OR arm_cm > 0)
        )
);

CREATE TABLE training_goals (
    id UUID PRIMARY KEY,
    customer_package_id UUID NOT NULL UNIQUE,
    target_weight_kg NUMERIC(6, 2),
    target_body_fat_percentage NUMERIC(5, 2),
    target_waist_cm NUMERIC(6, 2),
    note VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_training_goals_package
        FOREIGN KEY (customer_package_id)
            REFERENCES customer_packages (id) ON DELETE RESTRICT,
    CONSTRAINT chk_training_goals_weight
        CHECK (target_weight_kg IS NULL OR target_weight_kg > 0),
    CONSTRAINT chk_training_goals_body_fat
        CHECK (
            target_body_fat_percentage IS NULL
            OR target_body_fat_percentage BETWEEN 0 AND 100
        ),
    CONSTRAINT chk_training_goals_waist
        CHECK (target_waist_cm IS NULL OR target_waist_cm > 0)
);
