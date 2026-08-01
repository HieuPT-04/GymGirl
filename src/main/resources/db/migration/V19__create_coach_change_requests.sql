CREATE TABLE coach_change_requests (
    id UUID PRIMARY KEY,
    coach_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    request_type VARCHAR(30) NOT NULL,
    target_employment_type VARCHAR(20),
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    reason VARCHAR(500) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    reviewed_by UUID,
    reviewed_at TIMESTAMPTZ,
    review_reason VARCHAR(500),
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_coach_change_requests_coach
        FOREIGN KEY (coach_id) REFERENCES coaches (id) ON DELETE RESTRICT,
    CONSTRAINT fk_coach_change_requests_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT,
    CONSTRAINT fk_coach_change_requests_reviewer
        FOREIGN KEY (reviewed_by) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT chk_coach_change_requests_type
        CHECK (request_type IN ('EMPLOYMENT_TYPE', 'LEAVE')),
    CONSTRAINT chk_coach_change_requests_status
        CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    CONSTRAINT chk_coach_change_requests_payload
        CHECK (
            (request_type = 'EMPLOYMENT_TYPE'
                AND target_employment_type IN ('FULL_TIME', 'PART_TIME')
                AND starts_at IS NULL AND ends_at IS NULL)
            OR
            (request_type = 'LEAVE'
                AND target_employment_type IS NULL
                AND starts_at IS NOT NULL AND ends_at IS NOT NULL
                AND starts_at < ends_at)
        )
);

CREATE INDEX idx_coach_change_requests_branch_status_created
    ON coach_change_requests (branch_id, status, created_at DESC);

CREATE INDEX idx_coach_change_requests_coach_created
    ON coach_change_requests (coach_id, created_at DESC);
