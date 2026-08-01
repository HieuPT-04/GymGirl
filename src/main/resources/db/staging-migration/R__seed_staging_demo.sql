INSERT INTO gym_branches (id, code, name, status)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'DEFAULT',
    'Gym Girl - Staging',
    'ACTIVE'
)
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    status = EXCLUDED.status,
    updated_at = CURRENT_TIMESTAMP;

INSERT INTO user_accounts (id, normalized_phone, status)
VALUES
    ('00000000-0000-0000-0000-000000000301', '0900000000', 'ACTIVE'),
    ('00000000-0000-0000-0000-000000000302', '0901111111', 'ACTIVE'),
    ('00000000-0000-0000-0000-000000000303', '0902222222', 'ACTIVE')
ON CONFLICT (normalized_phone) DO UPDATE
SET status = EXCLUDED.status,
    updated_at = CURRENT_TIMESTAMP;

INSERT INTO user_roles (user_id, role_id)
SELECT account.id, role.id
FROM user_accounts account
JOIN roles role ON (
    (account.normalized_phone = '0900000000' AND role.code = 'ADMIN')
    OR (account.normalized_phone = '0901111111' AND role.code = 'USER')
    OR (account.normalized_phone = '0902222222' AND role.code = 'PT')
)
ON CONFLICT DO NOTHING;

INSERT INTO admin_permissions (admin_id, permission_id)
SELECT account.id, permission.id
FROM user_accounts account
CROSS JOIN permissions permission
WHERE account.normalized_phone = '0900000000'
  AND permission.code IN (
      'MANAGE_BRANCHES',
      'MANAGE_ADMINS',
      'VIEW_ALL_BRANCHES'
  )
ON CONFLICT DO NOTHING;

INSERT INTO admin_branch_access (admin_id, branch_id)
SELECT account.id, branch.id
FROM user_accounts account
JOIN gym_branches branch ON branch.code = 'DEFAULT'
WHERE account.normalized_phone = '0900000000'
ON CONFLICT DO NOTHING;

INSERT INTO customers (
    id,
    user_account_id,
    home_branch_id,
    full_name,
    date_of_birth,
    status
)
SELECT
    '00000000-0000-0000-0000-000000000401',
    account.id,
    branch.id,
    'Khách Demo',
    DATE '1998-05-20',
    'ACTIVE'
FROM user_accounts account
JOIN gym_branches branch ON branch.code = 'DEFAULT'
WHERE account.normalized_phone = '0901111111'
ON CONFLICT (user_account_id) DO NOTHING;

INSERT INTO health_profiles (id, customer_id, health_note)
VALUES (
    '00000000-0000-0000-0000-000000000501',
    '00000000-0000-0000-0000-000000000401',
    'Dữ liệu staging'
)
ON CONFLICT (customer_id) DO NOTHING;

INSERT INTO coaches (
    id,
    user_account_id,
    branch_id,
    full_name,
    employment_type,
    status
)
SELECT
    '00000000-0000-0000-0000-000000000601',
    account.id,
    branch.id,
    'PT Demo',
    'FULL_TIME',
    'ACTIVE'
FROM user_accounts account
JOIN gym_branches branch ON branch.code = 'DEFAULT'
WHERE account.normalized_phone = '0902222222'
ON CONFLICT (user_account_id) DO NOTHING;
