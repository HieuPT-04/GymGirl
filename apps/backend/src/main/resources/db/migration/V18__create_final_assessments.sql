CREATE TABLE final_assessments (
    id UUID PRIMARY KEY,
    customer_package_id UUID NOT NULL UNIQUE,
    assigned_coach_id UUID,
    status VARCHAR(20) NOT NULL,
    comment VARCHAR(2000),
    submitted_by UUID,
    submitted_at TIMESTAMPTZ,
    reviewed_by UUID,
    reviewed_at TIMESTAMPTZ,
    review_reason VARCHAR(1000),
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_final_assessments_package
        FOREIGN KEY (customer_package_id)
            REFERENCES customer_packages (id) ON DELETE RESTRICT,
    CONSTRAINT fk_final_assessments_coach
        FOREIGN KEY (assigned_coach_id) REFERENCES coaches (id) ON DELETE RESTRICT,
    CONSTRAINT fk_final_assessments_submitter
        FOREIGN KEY (submitted_by) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT fk_final_assessments_reviewer
        FOREIGN KEY (reviewed_by) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT chk_final_assessments_status
        CHECK (status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED')),
    CONSTRAINT chk_final_assessments_submission
        CHECK (
            (status = 'DRAFT' AND submitted_by IS NULL AND submitted_at IS NULL)
            OR (
                status IN ('SUBMITTED', 'APPROVED', 'REJECTED')
                AND submitted_by IS NOT NULL
                AND submitted_at IS NOT NULL
            )
        ),
    CONSTRAINT chk_final_assessments_review
        CHECK (
            (status IN ('DRAFT', 'SUBMITTED')
                AND reviewed_by IS NULL
                AND reviewed_at IS NULL)
            OR (
                status IN ('APPROVED', 'REJECTED')
                AND reviewed_by IS NOT NULL
                AND reviewed_at IS NOT NULL
            )
        )
);
