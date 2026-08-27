CREATE TABLE retention_cases (
    id UUID PRIMARY KEY,
    customer_id UUID NOT NULL,
    customer_package_id UUID,
    risk_score INTEGER NOT NULL,
    risk_level VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    primary_risk_reason VARCHAR(40),
    assigned_staff_id UUID,
    opened_at TIMESTAMPTZ NOT NULL,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_retention_cases_customer
        FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT,
    CONSTRAINT fk_retention_cases_package
        FOREIGN KEY (customer_package_id) REFERENCES customer_packages (id) ON DELETE SET NULL,
    CONSTRAINT fk_retention_cases_staff
        FOREIGN KEY (assigned_staff_id) REFERENCES user_accounts (id) ON DELETE SET NULL,
    CONSTRAINT chk_retention_cases_score CHECK (risk_score BETWEEN 0 AND 100),
    CONSTRAINT chk_retention_cases_level CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    CONSTRAINT chk_retention_cases_status CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RENEWED', 'CHURNED', 'CLOSED')),
    CONSTRAINT chk_retention_cases_reason CHECK (
        primary_risk_reason IS NULL OR primary_risk_reason IN (
            'INACTIVE',
            'LOW_SESSION',
            'EXPIRING_SOON',
            'LOW_RATING',
            'FREQUENT_CANCELLATION',
            'NO_SHOW',
            'EXPIRED_NOT_RENEWED'
        )
    )
);

CREATE UNIQUE INDEX uq_retention_cases_open_customer_package
    ON retention_cases (customer_id, customer_package_id)
    WHERE status IN ('OPEN', 'IN_PROGRESS');

CREATE INDEX idx_retention_cases_status_level
    ON retention_cases (status, risk_level, updated_at DESC);

CREATE TABLE retention_risks (
    id UUID PRIMARY KEY,
    retention_case_id UUID NOT NULL,
    type VARCHAR(40) NOT NULL,
    score INTEGER NOT NULL,
    detected_at TIMESTAMPTZ NOT NULL,
    resolved_at TIMESTAMPTZ,
    metadata VARCHAR(1000),
    CONSTRAINT fk_retention_risks_case
        FOREIGN KEY (retention_case_id) REFERENCES retention_cases (id) ON DELETE CASCADE,
    CONSTRAINT chk_retention_risks_score CHECK (score > 0),
    CONSTRAINT chk_retention_risks_type CHECK (type IN (
        'INACTIVE',
        'LOW_SESSION',
        'EXPIRING_SOON',
        'LOW_RATING',
        'FREQUENT_CANCELLATION',
        'NO_SHOW',
        'EXPIRED_NOT_RENEWED'
    ))
);

CREATE UNIQUE INDEX uq_retention_risks_case_type_active
    ON retention_risks (retention_case_id, type)
    WHERE resolved_at IS NULL;

CREATE TABLE customer_follow_ups (
    id UUID PRIMARY KEY,
    retention_case_id UUID NOT NULL,
    customer_id UUID NOT NULL,
    staff_id UUID NOT NULL,
    type VARCHAR(20) NOT NULL,
    result VARCHAR(30) NOT NULL,
    note TEXT,
    next_follow_up_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_customer_follow_ups_case
        FOREIGN KEY (retention_case_id) REFERENCES retention_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_customer_follow_ups_customer
        FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT,
    CONSTRAINT fk_customer_follow_ups_staff
        FOREIGN KEY (staff_id) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT chk_customer_follow_ups_type CHECK (type IN ('CALL', 'IN_PERSON', 'ZALO', 'OTHER')),
    CONSTRAINT chk_customer_follow_ups_result CHECK (result IN (
        'CONTACTED',
        'CALL_BACK',
        'INTERESTED',
        'RENEWED',
        'NOT_INTERESTED',
        'NO_RESPONSE'
    ))
);

CREATE INDEX idx_customer_follow_ups_case_created
    ON customer_follow_ups (retention_case_id, created_at DESC);
