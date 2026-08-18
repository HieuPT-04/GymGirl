CREATE TABLE customers (
    id UUID PRIMARY KEY,
    user_account_id UUID NOT NULL UNIQUE,
    home_branch_id UUID NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    date_of_birth DATE,
    address VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_customers_account
        FOREIGN KEY (user_account_id) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT fk_customers_branch
        FOREIGN KEY (home_branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT,
    CONSTRAINT chk_customers_status
        CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

CREATE TABLE health_profiles (
    id UUID PRIMARY KEY,
    customer_id UUID NOT NULL UNIQUE,
    medical_conditions VARCHAR(1000),
    injury_history VARCHAR(1000),
    health_note VARCHAR(2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_health_profiles_customer
        FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT
);

CREATE INDEX idx_customers_branch_status
    ON customers (home_branch_id, status);

CREATE INDEX idx_customers_full_name
    ON customers (full_name);
