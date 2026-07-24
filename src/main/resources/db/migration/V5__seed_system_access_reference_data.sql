INSERT INTO roles (id, code, name)
VALUES
    ('00000000-0000-0000-0000-000000000101', 'USER', 'Khách hàng'),
    ('00000000-0000-0000-0000-000000000102', 'PT', 'Huấn luyện viên'),
    ('00000000-0000-0000-0000-000000000103', 'ADMIN', 'Quản trị viên')
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name;

INSERT INTO permissions (id, code, name)
VALUES
    (
        '00000000-0000-0000-0000-000000000201',
        'MANAGE_BRANCHES',
        'Quản lý chi nhánh'
    ),
    (
        '00000000-0000-0000-0000-000000000202',
        'MANAGE_ADMINS',
        'Quản lý tài khoản Admin'
    ),
    (
        '00000000-0000-0000-0000-000000000203',
        'VIEW_ALL_BRANCHES',
        'Xem tất cả chi nhánh'
    )
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name;
