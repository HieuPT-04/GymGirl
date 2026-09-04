ALTER TABLE branch_operation_settings
    ADD COLUMN IF NOT EXISTS package_transfer_fee_vnd BIGINT NOT NULL DEFAULT 0;

CREATE TABLE package_transfers (
    id UUID PRIMARY KEY,
    customer_package_id UUID NOT NULL,
    from_customer_id UUID NOT NULL,
    to_customer_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    fee_vnd BIGINT NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    payment_reference VARCHAR(100),
    note VARCHAR(500),
    transferred_by UUID NOT NULL,
    transferred_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_package_transfers_package
        FOREIGN KEY (customer_package_id) REFERENCES customer_packages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_package_transfers_from_customer
        FOREIGN KEY (from_customer_id) REFERENCES customers (id) ON DELETE RESTRICT,
    CONSTRAINT fk_package_transfers_to_customer
        FOREIGN KEY (to_customer_id) REFERENCES customers (id) ON DELETE RESTRICT,
    CONSTRAINT fk_package_transfers_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT,
    CONSTRAINT fk_package_transfers_actor
        FOREIGN KEY (transferred_by) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT chk_package_transfers_fee
        CHECK (fee_vnd >= 0),
    CONSTRAINT chk_package_transfers_method
        CHECK (payment_method IN ('CASH', 'BANK_TRANSFER'))
);

CREATE INDEX idx_package_transfers_package_created
    ON package_transfers (customer_package_id, created_at DESC);

CREATE INDEX idx_package_transfers_branch_created
    ON package_transfers (branch_id, created_at DESC);
