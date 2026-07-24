CREATE TABLE package_plans (
    id UUID PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    price_vnd BIGINT NOT NULL,
    capacity INTEGER NOT NULL,
    total_sessions INTEGER NOT NULL,
    display_order INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_package_plans_price
        CHECK (price_vnd > 0),
    CONSTRAINT chk_package_plans_capacity
        CHECK (capacity > 0),
    CONSTRAINT chk_package_plans_total_sessions
        CHECK (total_sessions > 0),
    CONSTRAINT chk_package_plans_display_order
        CHECK (display_order > 0),
    CONSTRAINT chk_package_plans_status
        CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

CREATE INDEX idx_package_plans_status_order
    ON package_plans (status, display_order);

INSERT INTO package_plans (
    id,
    code,
    name,
    price_vnd,
    capacity,
    total_sessions,
    display_order,
    status
)
VALUES
    (
        '00000000-0000-0000-0000-000000001501',
        'GROUP_1_TO_5',
        'Gói nhóm 1 PT / tối đa 5 khách',
        2600000,
        5,
        12,
        1,
        'ACTIVE'
    ),
    (
        '00000000-0000-0000-0000-000000001502',
        'SMALL_GROUP_1_TO_2',
        'Gói nhóm nhỏ 1 PT / tối đa 2 khách',
        3600000,
        2,
        12,
        2,
        'ACTIVE'
    ),
    (
        '00000000-0000-0000-0000-000000001503',
        'PERSONAL_1_TO_1',
        'Gói cá nhân 1 PT / 1 khách',
        5600000,
        1,
        12,
        3,
        'ACTIVE'
    );
