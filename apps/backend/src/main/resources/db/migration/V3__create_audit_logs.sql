CREATE TABLE audit_logs (
    id UUID PRIMARY KEY,
    actor_id UUID,
    branch_id UUID,
    action VARCHAR(100) NOT NULL,
    target_type VARCHAR(100) NOT NULL,
    target_id VARCHAR(100) NOT NULL,
    before_state JSONB,
    after_state JSONB,
    reason VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_logs_actor
        FOREIGN KEY (actor_id) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT fk_audit_logs_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT
);

CREATE INDEX idx_audit_logs_actor_created
    ON audit_logs (actor_id, created_at DESC);

CREATE INDEX idx_audit_logs_target_created
    ON audit_logs (target_type, target_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_audit_log_changes()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_append_only
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_changes();
