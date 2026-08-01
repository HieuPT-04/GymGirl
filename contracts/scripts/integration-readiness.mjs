const apiUrl = (process.env.WOMEN_GYM_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const adminPhone = process.env.WOMEN_GYM_ADMIN_PHONE ?? '0900000000';
const customerPhone = process.env.WOMEN_GYM_CUSTOMER_PHONE;
const coachPhone = process.env.WOMEN_GYM_COACH_PHONE;
const otpCode = process.env.WOMEN_GYM_DEV_OTP ?? '123456';
const deviceId = process.env.WOMEN_GYM_DEVICE_ID ?? 'women-gym-integration-check';
const timeoutMs = Number(process.env.WOMEN_GYM_CHECK_TIMEOUT_MS ?? 5000);

const checks = [];

function pass(label, detail = '') {
  checks.push({ ok: true, label, detail });
  console.log(`✓ ${label}${detail ? ` — ${detail}` : ''}`);
}

function fail(label, detail) {
  checks.push({ ok: false, label, detail });
  console.error(`✗ ${label} — ${detail}`);
}

function errorMessage(error) {
  if (!(error instanceof Error)) return String(error);
  const cause = error.cause;
  if (cause && typeof cause === 'object' && 'code' in cause) {
    return `${error.message} (${String(cause.code)})`;
  }
  return error.message;
}

async function http(path, init = {}, token) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  try {
    const response = await fetch(`${apiUrl}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
    const text = await response.text();
    let body;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    if (!response.ok) {
      const message = body?.message ?? body?.error ?? text ?? response.statusText;
      throw new Error(`${response.status} ${message}`.trim());
    }
    return body;
  } finally {
    clearTimeout(timer);
  }
}

function unwrap(body, label) {
  if (!body || body.success !== true || !('data' in body)) {
    throw new Error(`${label} không trả ApiResponse { success, data }`);
  }
  return body.data;
}

function requireArray(value, label) {
  if (!Array.isArray(value)) throw new Error(`${label} không trả danh sách`);
  return value;
}

async function login(phone, role, deviceSuffix) {
  const roleDeviceId = `${deviceId}-${deviceSuffix}`;
  const challenge = unwrap(await http('/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify({ phone, deviceId: roleDeviceId }),
  }), `${role} OTP request`);
  if (!challenge?.challengeId || !challenge?.expiresAt || !challenge?.resendAvailableAt) {
    throw new Error(`${role} OTP thiếu challengeId/expiresAt/resendAvailableAt`);
  }

  const session = unwrap(await http('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify({
      challengeId: challenge.challengeId,
      code: otpCode,
      deviceId: roleDeviceId,
    }),
  }), `${role} OTP verify`);
  if (!session?.accessToken || !session?.refreshToken) {
    throw new Error(`${role} OTP thiếu accessToken/refreshToken`);
  }

  const me = unwrap(await http('/me', {}, session.accessToken), `${role} /me`);
  if (!Array.isArray(me.roles) || !me.roles.includes(role)) {
    throw new Error(`tài khoản ${phone} không có role ${role}`);
  }
  return { token: session.accessToken, me };
}

function currentMonthRange() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const today = formatter.format(now);
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

async function run() {
  console.log(`Women Gym integration readiness\nBackend: ${apiUrl}\n`);

  try {
    const health = await http('/actuator/health');
    if (health?.status !== 'UP') throw new Error(`trạng thái ${health?.status ?? 'không xác định'}`);
    pass('Backend health', 'UP');
  } catch (error) {
    fail('Backend health', errorMessage(error));
    console.error('\nBackend chưa sẵn sàng. Hãy bật PostgreSQL và chạy Spring Boot với profile dev rồi thử lại.');
    process.exitCode = 1;
    return;
  }

  let token;
  try {
    const challenge = unwrap(await http('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone: adminPhone, deviceId }),
    }), 'OTP request');
    if (!challenge?.challengeId || !challenge?.expiresAt || !challenge?.resendAvailableAt) {
      throw new Error('thiếu challengeId/expiresAt/resendAvailableAt');
    }
    pass('OTP request', adminPhone);

    const session = unwrap(await http('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ challengeId: challenge.challengeId, code: otpCode, deviceId }),
    }), 'OTP verify');
    if (!session?.accessToken || !session?.refreshToken) throw new Error('thiếu accessToken/refreshToken');
    token = session.accessToken;
    pass('OTP verify', 'đã nhận access và refresh token');
  } catch (error) {
    fail('Đăng nhập Admin', errorMessage(error));
    process.exitCode = 1;
    return;
  }

  let branchId;
  try {
    const me = unwrap(await http('/me', {}, token), '/me');
    if (!Array.isArray(me.roles) || !me.roles.includes('ADMIN')) {
      throw new Error(`tài khoản ${adminPhone} không có role ADMIN`);
    }
    pass('Danh tính Admin', `${me.phone} · ${me.roles.join(', ')}`);

    const branches = requireArray(unwrap(await http('/admin/branches', {}, token), 'branches'), 'branches');
    const branch = branches.find((item) => item.status === 'ACTIVE') ?? branches[0];
    if (!branch?.id) throw new Error('Backend chưa có chi nhánh');
    branchId = branch.id;
    pass('Chi nhánh vận hành', `${branch.code ?? branch.id} · ${branch.name ?? ''}`.trim());
  } catch (error) {
    fail('Tài khoản/chi nhánh', errorMessage(error));
    process.exitCode = 1;
    return;
  }

  const encodedBranchId = encodeURIComponent(branchId);
  const readChecks = [
    {
      label: 'Cấu hình vận hành',
      path: `/admin/branches/${encodedBranchId}/operation-settings`,
      validate: (value) => {
        if (!value?.openingStart || !value?.openingEnd) throw new Error('thiếu openingStart/openingEnd');
        return `${value.openingStart}–${value.openingEnd}`;
      },
    },
    {
      label: 'Danh mục gói',
      path: '/package-plans',
      validate: (value) => `${requireArray(value, 'package-plans').length} gói`,
    },
    {
      label: 'Danh sách khách',
      path: `/customers?branchId=${encodedBranchId}&page=0&size=1&sort=createdAt,desc`,
      validate: (value) => {
        if (!Array.isArray(value?.content)) throw new Error('không trả Spring Page');
        return `${value.totalElements ?? value.content.length} khách`;
      },
    },
    {
      label: 'Danh sách PT',
      path: `/coaches?branchId=${encodedBranchId}`,
      validate: (value) => `${requireArray(value, 'coaches').length} PT`,
    },
    {
      label: 'Tuần vận hành',
      path: `/schedule-weeks?branchId=${encodedBranchId}`,
      validate: (value) => `${requireArray(value, 'schedule-weeks').length} tuần hiện tại/kế tiếp`,
    },
    {
      label: 'Hàng đợi đánh giá cuối gói',
      path: `/admin/final-assessments?branchId=${encodedBranchId}`,
      validate: (value) => `${requireArray(value, 'final-assessments').length} hồ sơ`,
    },
    {
      label: 'Nhật ký vận hành',
      path: `/admin/audit-logs?branchId=${encodedBranchId}`,
      validate: (value) => `${requireArray(value, 'audit-logs').length} bản ghi`,
    },
  ];

  for (const check of readChecks) {
    try {
      const value = unwrap(await http(check.path, {}, token), check.label);
      pass(check.label, check.validate(value));
    } catch (error) {
      fail(check.label, errorMessage(error));
    }
  }

  try {
    const { from, to } = currentMonthRange();
    const params = new URLSearchParams({ branchId, from, to });
    const report = unwrap(await http(`/admin/reports?${params}`, {}, token), 'Báo cáo');
    if (typeof report !== 'object' || report === null) throw new Error('response rỗng');
    pass('Báo cáo tháng', `${from} → ${to}`);

    const drillDownParams = new URLSearchParams({
      branchId,
      from,
      to,
      source: 'PAYMENT',
      limit: '1',
    });
    const reportRows = requireArray(
      unwrap(await http(`/admin/reports/drill-down?${drillDownParams}`, {}, token), 'Chi tiết báo cáo'),
      'Chi tiết báo cáo',
    );
    pass('Chi tiết báo cáo', `${reportRows.length} dòng doanh thu mẫu`);
  } catch (error) {
    fail('Báo cáo tháng', errorMessage(error));
  }

  try {
    const customerPage = unwrap(
      await http(`/customers?branchId=${encodedBranchId}&page=0&size=1&sort=createdAt,desc`, {}, token),
      'Khách và gói',
    );
    if (!Array.isArray(customerPage?.content)) throw new Error('danh sách khách không trả Spring Page');
    const customer = customerPage.content[0];
    if (!customer) {
      pass('Liên kết khách → gói', 'chi nhánh chưa có khách để kiểm tra sâu');
    } else {
      const customerPackages = requireArray(
        unwrap(await http(`/customers/${encodeURIComponent(customer.id)}/packages`, {}, token), 'Gói của khách'),
        'Gói của khách',
      );
      pass('Liên kết khách → gói', `${customer.phone ?? customer.id} · ${customerPackages.length} gói`);
    }
  } catch (error) {
    fail('Liên kết khách → gói', errorMessage(error));
  }

  try {
    const coaches = requireArray(
      unwrap(await http(`/coaches?branchId=${encodedBranchId}`, {}, token), 'Danh sách PT'),
      'Danh sách PT',
    );
    const coach = coaches[0];
    if (!coach) {
      pass('Liên kết PT → lịch làm', 'chi nhánh chưa có PT để kiểm tra sâu');
    } else {
      const now = new Date();
      const from = new Date(now.getTime() - 7 * 86_400_000).toISOString();
      const to = new Date(now.getTime() + 14 * 86_400_000).toISOString();
      const ranges = requireArray(
        unwrap(
          await http(`/coaches/${encodeURIComponent(coach.id)}/schedule?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {}, token),
          'Lịch PT',
        ),
        'Lịch PT',
      );
      pass('Liên kết PT → lịch làm', `${coach.fullName ?? coach.id} · ${ranges.length} khoảng thời gian`);
    }

    const changeRequests = requireArray(
      unwrap(await http(`/admin/coach-change-requests?branchId=${encodedBranchId}`, {}, token), 'Yêu cầu đổi ca'),
      'Yêu cầu đổi ca',
    );
    pass('Yêu cầu nghỉ/đổi ca PT', `${changeRequests.length} yêu cầu`);
  } catch (error) {
    fail('Liên kết PT và yêu cầu đổi ca', errorMessage(error));
  }

  try {
    const weeks = requireArray(
      unwrap(await http(`/schedule-weeks?branchId=${encodedBranchId}`, {}, token), 'Tuần vận hành'),
      'Tuần vận hành',
    );
    const week = weeks.at(-1);
    if (!week) {
      pass('Liên kết tuần → lớp/booking', 'chi nhánh chưa có tuần vận hành để kiểm tra sâu');
    } else {
      const operations = unwrap(
        await http(`/schedule-weeks/${encodeURIComponent(week.id)}/operations`, {}, token),
        'Lớp và booking trong tuần',
      );
      if (!Array.isArray(operations?.sessions) || !Array.isArray(operations?.bookings)) {
        throw new Error('operations thiếu sessions/bookings');
      }
      const demands = requireArray(
        unwrap(
          await http(`/booking-demands?branchId=${encodedBranchId}&scheduleWeekId=${encodeURIComponent(week.id)}`, {}, token),
          'Nhu cầu booking',
        ),
        'Nhu cầu booking',
      );
      pass(
        'Liên kết tuần → lớp/booking/nhu cầu',
        `${operations.sessions.length} lớp · ${operations.bookings.length} booking · ${demands.length} nhóm nhu cầu`,
      );
    }
  } catch (error) {
    fail('Liên kết tuần → lớp/booking/nhu cầu', errorMessage(error));
  }

  if (customerPhone) {
    try {
      const customer = await login(customerPhone, 'USER', 'customer');
      const profile = unwrap(
        await http('/me/customer-profile', {}, customer.token),
        'Customer profile',
      );
      if (!profile?.customer?.id && !profile?.id) {
        throw new Error('hồ sơ khách không có customer id');
      }
      const currentSchedule = unwrap(
        await http('/me/schedule?week=current', {}, customer.token),
        'Customer current schedule',
      );
      const nextSchedule = unwrap(
        await http('/me/schedule?week=next', {}, customer.token),
        'Customer next schedule',
      );
      const bookings = requireArray(
        unwrap(await http('/me/bookings', {}, customer.token), 'Customer bookings'),
        'Customer bookings',
      );
      requireArray(
        unwrap(await http('/me/notifications', {}, customer.token), 'Customer notifications'),
        'Customer notifications',
      );
      pass(
        'Mobile Customer dùng cùng Backend',
        `${customer.me.phone} · ${bookings.length} booking · tuần ${currentSchedule?.week?.status ?? 'current'}/${nextSchedule?.week?.status ?? 'next'}`,
      );
    } catch (error) {
      fail('Mobile Customer dùng cùng Backend', errorMessage(error));
    }
  } else {
    console.log('– Bỏ qua Mobile Customer (chưa đặt WOMEN_GYM_CUSTOMER_PHONE)');
  }

  if (coachPhone) {
    try {
      const coach = await login(coachPhone, 'PT', 'coach');
      const profile = unwrap(await http('/me/coach', {}, coach.token), 'Coach profile');
      if (!profile?.id) throw new Error('hồ sơ PT không có id');
      const now = new Date();
      const from = new Date(now.getTime() - 7 * 86_400_000).toISOString();
      const to = new Date(now.getTime() + 14 * 86_400_000).toISOString();
      const classes = requireArray(
        unwrap(
          await http(`/me/coach/classes?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {}, coach.token),
          'Coach classes',
        ),
        'Coach classes',
      );
      requireArray(
        unwrap(await http('/me/coach/change-requests', {}, coach.token), 'Coach change requests'),
        'Coach change requests',
      );
      requireArray(
        unwrap(await http('/me/coach/final-assessments', {}, coach.token), 'Coach assessments'),
        'Coach assessments',
      );
      pass('Mobile PT dùng cùng Backend', `${coach.me.phone} · ${classes.length} lớp trong khoảng kiểm tra`);
    } catch (error) {
      fail('Mobile PT dùng cùng Backend', errorMessage(error));
    }
  } else {
    console.log('– Bỏ qua Mobile PT (chưa đặt WOMEN_GYM_COACH_PHONE)');
  }

  const failed = checks.filter((check) => !check.ok);
  console.log(`\nKết quả: ${checks.length - failed.length}/${checks.length} kiểm tra đạt.`);
  if (failed.length) {
    console.error('Tích hợp chưa sẵn sàng; xem các dòng ✗ ở trên.');
    process.exitCode = 1;
  } else {
    console.log('Các API đọc cốt lõi của Admin và các vai trò Mobile được cấu hình đã sẵn sàng trên cùng Backend/database.');
  }
}

await run();
