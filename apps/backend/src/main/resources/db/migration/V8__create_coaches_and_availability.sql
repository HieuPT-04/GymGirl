CREATE TABLE coaches (
    id UUID PRIMARY KEY,
    user_account_id UUID NOT NULL UNIQUE,
    branch_id UUID NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    employment_type VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_coaches_account
        FOREIGN KEY (user_account_id) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT fk_coaches_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT,
    CONSTRAINT chk_coaches_employment_type
        CHECK (employment_type IN ('FULL_TIME', 'PART_TIME')),
    CONSTRAINT chk_coaches_status
        CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

CREATE INDEX idx_coaches_branch_status
    ON coaches (branch_id, status);

CREATE TABLE coach_availabilities (
    id UUID PRIMARY KEY,
    coach_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_coach_availabilities_coach
        FOREIGN KEY (coach_id) REFERENCES coaches (id) ON DELETE RESTRICT,
    CONSTRAINT fk_coach_availabilities_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT,
    CONSTRAINT fk_coach_availabilities_creator
        FOREIGN KEY (created_by) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT chk_coach_availabilities_range
        CHECK (starts_at < ends_at)
);

CREATE INDEX idx_coach_availabilities_coach_time
    ON coach_availabilities (coach_id, starts_at, ends_at);

CREATE TABLE coach_leaves (
    id UUID PRIMARY KEY,
    coach_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    reason VARCHAR(500) NOT NULL,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_coach_leaves_coach
        FOREIGN KEY (coach_id) REFERENCES coaches (id) ON DELETE RESTRICT,
    CONSTRAINT fk_coach_leaves_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT,
    CONSTRAINT fk_coach_leaves_creator
        FOREIGN KEY (created_by) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT chk_coach_leaves_range
        CHECK (starts_at < ends_at)
);

CREATE INDEX idx_coach_leaves_coach_time
    ON coach_leaves (coach_id, starts_at, ends_at);
