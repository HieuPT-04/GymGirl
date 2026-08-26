CREATE TABLE blocked_users (
                               id UUID PRIMARY KEY,
                               blocker_id UUID NOT NULL,
                               blocked_id UUID NOT NULL,
                               created_at TIMESTAMP NOT NULL,

                               CONSTRAINT uk_blocked_users_blocker_blocked
                                   UNIQUE (blocker_id, blocked_id),

                               CONSTRAINT chk_blocked_users_no_self_block
                                   CHECK (blocker_id <> blocked_id)
);