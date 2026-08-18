CREATE TABLE user_notifications (
    id UUID PRIMARY KEY,
    user_account_id UUID NOT NULL,
    branch_id UUID,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(150) NOT NULL,
    body VARCHAR(500) NOT NULL,
    target_type VARCHAR(80),
    target_id VARCHAR(100),
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_notifications_user
        FOREIGN KEY (user_account_id) REFERENCES user_accounts (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_notifications_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE SET NULL
);

CREATE INDEX idx_user_notifications_inbox
    ON user_notifications (user_account_id, created_at DESC);

CREATE INDEX idx_user_notifications_unread
    ON user_notifications (user_account_id, read_at)
    WHERE read_at IS NULL;
