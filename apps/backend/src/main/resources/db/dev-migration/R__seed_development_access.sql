INSERT INTO gym_branches (id, code, name, status)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'DEFAULT',
    'Gym Girl - Chi nhánh mặc định',
    'ACTIVE'
)
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    status = EXCLUDED.status,
    updated_at = CURRENT_TIMESTAMP;

INSERT INTO user_accounts (id, normalized_phone, status)
VALUES (
    '00000000-0000-0000-0000-000000000301',
    '0900000000',
    'ACTIVE'
)
ON CONFLICT (normalized_phone) DO UPDATE
SET status = EXCLUDED.status,
    updated_at = CURRENT_TIMESTAMP;

INSERT INTO user_roles (user_id, role_id)
SELECT account.id, role.id
FROM user_accounts account
JOIN roles role ON role.code = 'ADMIN'
WHERE account.normalized_phone = '0900000000'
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
