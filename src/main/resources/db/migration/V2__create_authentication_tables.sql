CREATE TABLE otp_challenges (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    otp_hash VARCHAR(100) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    resend_available_at TIMESTAMPTZ NOT NULL,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL,
    consumed_at TIMESTAMPTZ,
    request_ip VARCHAR(64),
    device_id VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_otp_challenges_user
        FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT chk_otp_challenges_attempts
        CHECK (failed_attempts >= 0 AND max_attempts > 0),
    CONSTRAINT chk_otp_challenges_expiry
        CHECK (expires_at > created_at)
);

CREATE INDEX idx_otp_challenges_user_created
    ON otp_challenges (user_id, created_at DESC);

CREATE TABLE refresh_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    device_id VARCHAR(100) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    replaced_by_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMPTZ,
    CONSTRAINT fk_refresh_sessions_user
        FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT fk_refresh_sessions_replacement
        FOREIGN KEY (replaced_by_id) REFERENCES refresh_sessions (id) ON DELETE RESTRICT,
    CONSTRAINT uq_refresh_sessions_token_hash UNIQUE (token_hash),
    CONSTRAINT chk_refresh_sessions_expiry
        CHECK (expires_at > created_at)
);

CREATE INDEX idx_refresh_sessions_user_active
    ON refresh_sessions (user_id, expires_at)
    WHERE revoked_at IS NULL;
