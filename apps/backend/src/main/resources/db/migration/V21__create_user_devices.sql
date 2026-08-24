CREATE TABLE user_devices (
                              id UUID PRIMARY KEY,
                              user_account_id UUID NOT NULL,
                              fcm_token VARCHAR(512) NOT NULL,
                              platform VARCHAR(20) NOT NULL,
                              active BOOLEAN NOT NULL DEFAULT TRUE,
                              last_seen_at TIMESTAMPTZ,
                              created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                              updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

                              CONSTRAINT fk_user_devices_user
                                  FOREIGN KEY (user_account_id)
                                      REFERENCES user_accounts(id)
                                      ON DELETE CASCADE,

                              CONSTRAINT chk_user_devices_platform
                                  CHECK (platform IN ('android', 'ios')),

                              CONSTRAINT uq_user_devices_fcm_token
                                  UNIQUE (fcm_token)
);

CREATE INDEX idx_user_devices_user_active
    ON user_devices(user_account_id, active);