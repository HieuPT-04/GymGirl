CREATE TABLE direct_chat_invites (
    id UUID PRIMARY KEY,
    inviter_id UUID NOT NULL REFERENCES user_accounts(id),
    invited_user_id UUID NOT NULL REFERENCES user_accounts(id),
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMP NOT NULL,
    responded_at TIMESTAMP
);

CREATE INDEX idx_direct_chat_invites_invited_status
    ON direct_chat_invites(invited_user_id, status);

CREATE UNIQUE INDEX uk_direct_chat_invites_pending_pair
    ON direct_chat_invites(inviter_id, invited_user_id)
    WHERE status = 'PENDING';
