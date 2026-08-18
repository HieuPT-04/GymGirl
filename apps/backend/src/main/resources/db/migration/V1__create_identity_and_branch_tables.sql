CREATE TABLE gym_branches (
    id UUID PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    address VARCHAR(255),
    phone VARCHAR(20),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_gym_branches_status
        CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

CREATE TABLE user_accounts (
    id UUID PRIMARY KEY,
    normalized_phone VARCHAR(20) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_user_accounts_status
        CHECK (status IN ('ACTIVE', 'INACTIVE', 'BLOCKED'))
);

CREATE TABLE roles (
    id UUID PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    CONSTRAINT chk_roles_code
        CHECK (code IN ('USER', 'PT', 'ADMIN'))
);

CREATE TABLE permissions (
    id UUID PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL
);

CREATE TABLE user_roles (
    user_id UUID NOT NULL,
    role_id UUID NOT NULL,
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_roles_user
        FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT fk_user_roles_role
        FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE RESTRICT
);

CREATE TABLE admin_permissions (
    admin_id UUID NOT NULL,
    permission_id UUID NOT NULL,
    PRIMARY KEY (admin_id, permission_id),
    CONSTRAINT fk_admin_permissions_admin
        FOREIGN KEY (admin_id) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT fk_admin_permissions_permission
        FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE RESTRICT
);

CREATE TABLE admin_branch_access (
    admin_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    PRIMARY KEY (admin_id, branch_id),
    CONSTRAINT fk_admin_branch_access_admin
        FOREIGN KEY (admin_id) REFERENCES user_accounts (id) ON DELETE RESTRICT,
    CONSTRAINT fk_admin_branch_access_branch
        FOREIGN KEY (branch_id) REFERENCES gym_branches (id) ON DELETE RESTRICT
);

CREATE INDEX idx_admin_branch_access_branch
    ON admin_branch_access (branch_id);
