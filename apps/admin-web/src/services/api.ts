import axios from 'axios';
import type {
  BodyMeasurement,
  BookingStatus,
  ApiClassSessionStatus,
  ApiCoachStatus,
  CoachChangeRequestStatus,
  CoachChangeRequestType,
  CoachEmploymentType,
  CustomerPackageStatus,
  FinalAssessmentStatus,
  ScheduleWeekStatus,
} from '@women-gym/contracts';

/**
 * Spring Boot returns every successful and failed response in this envelope.
 * Keep the transport contract here so pages never need to know API internals.
 */
export type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
  code?: string;
  requestId?: string;
  fieldErrors?: Array<{ field: string; message: string }>;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: string;
  refreshExpiresAt: string;
  passwordChangeRequired: boolean;
};

export type BackendScheduleWeek = {
  id: string;
  branchId: string;
  weekStart: string;
  weekEnd: string;
  status: ScheduleWeekStatus;
  publishedAt?: string | null;
};

export type BackendCoach = {
  id: string;
  userAccountId: string;
  branchId: string;
  phone: string;
  fullName: string;
  employmentType: CoachEmploymentType;
  status: ApiCoachStatus;
  createdAt: string;
};

export type BackendClassSession = {
  id: string;
  scheduleWeekId: string;
  branchId: string;
  coachId?: string | null;
  planCode: string;
  capacity: number;
  startsAt: string;
  endsAt: string;
  status: ApiClassSessionStatus;
  assignedBookingCount: number;
};

export type BackendAdminBooking = {
  id: string;
  scheduleWeekId: string;
  customerId: string;
  customerPackageId: string;
  branchId: string;
  classSessionId?: string | null;
  planCode: string;
  planCapacity: number;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
};

export type BackendScheduleOperations = {
  week: BackendScheduleWeek;
  sessions: BackendClassSession[];
  bookings: BackendAdminBooking[];
};
export type BackendBookingDemand = {
  scheduleWeekId: string;
  branchId: string;
  startsAt: string;
  endsAt: string;
  planCode: string;
  planCapacity: number;
  bookingCount: number;
  classCount: number;
  projectedSlots: number;
  requiredCoachCount: number;
  availableCoachCountAtSlot: number;
  totalRequiredCoachCountAtSlot: number;
  missingCoachCountAtSlot: number;
};
export type BackendMeasurement = BodyMeasurement;
export type BackendPayment = {
  id: string;
  amountVnd: number;
  paymentMethod: 'CASH' | 'BANK_TRANSFER';
  status: 'PAID' | 'VOIDED';
  paymentReference?: string | null;
  paidAt: string;
};
export type BackendCustomerPackage = {
  id: string;
  customerId: string;
  planCode: string;
  planName: string;
  priceVnd: number;
  totalSessions: number;
  completedSessions: number;
  status: CustomerPackageStatus;
  activatedAt: string;
  initialMeasurement?: BackendMeasurement | null;
  goal?: { note?: string | null } | null;
  payment?: BackendPayment | null;
};
export type BackendFinalAssessment = {
  id: string;
  customerPackageId: string;
  status: FinalAssessmentStatus;
  assignedCoachId?: string | null;
  comment?: string | null;
  initialMeasurement: BackendMeasurement;
  finalMeasurement?: BackendMeasurement | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  reviewReason?: string | null;
};
export type BackendFinalAssessmentQueueItem = {
  customerId: string;
  customerName: string;
  customerPackage: {
    id: string;
    planCode: string;
    planName: string;
    status: string;
    initialMeasurement: BackendMeasurement;
  };
  assessment?: BackendFinalAssessment | null;
};
export type BackendAdminReport = {
  branchId: string;
  from: string;
  to: string;
  revenue: { totalRevenueVnd: number; cashRevenueVnd: number; bankTransferRevenueVnd: number; paymentCount: number; newPackageCount: number };
  operations: { openedClasses: number; closedClasses: number; totalCapacity: number; occupiedSlots: number; checkedIn: number; completed: number; noShow: number; cancelled: number; occupancyRate: number };
  packages: { active: number; paused: number; awaitingAssessment: number; completed: number; cancelled: number };
  customers: { newCustomers: number; repurchasedCustomers: number; completedCustomers: number; noShowCustomers: number };
  coachDailyLoad: Array<{ date: string; coachId: string; coachName: string; classCount: number; customerCount: number }>;
  reconciliation: { paymentRevenueVnd: number; packageRevenueVnd: number; revenueMatches: boolean; completedBookings: number; appliedLedgers: number; progressMatches: boolean };
};
export type BackendReportSource = 'PAYMENT' | 'CLASS_SESSION' | 'BOOKING' | 'CUSTOMER_PACKAGE' | 'SESSION_LEDGER';
export type BackendReportSourceRow = {
  source: BackendReportSource;
  id: string;
  occurredAt: string;
  status: string;
  amountVnd?: number | null;
  referenceId?: string | null;
};
export type BackendAuditLog = {
  id: string;
  actorId?: string | null;
  branchId?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  beforeState?: unknown;
  afterState?: unknown;
  reason?: string | null;
  createdAt: string;
};
export type BackendErrorLogListItem = {
  id: string;
  exceptionType: string;
  message?: string | null;
  requestMethod?: string | null;
  requestPath?: string | null;
  statusCode?: number | null;
  requestId?: string | null;
  createdAt: string;
};
export type BackendErrorLogDetail = BackendErrorLogListItem & {
  stackTrace?: string | null;
};
export type BackendErrorLogParams = {
  page?: number;
  size?: number;
  sort?: string;
  search?: string;
  status?: string;
  method?: string;
};
/**
 * PerformanceLog entity fields confirmed from backend entity:
 * id, className, methodName, durationMs, severity, createdAt
 * requestPath / requestMethod / requestId do NOT exist in entity — not included.
 */
export type BackendPerformanceLog = {
  id: string;
  className: string;
  methodName: string;
  durationMs: number;
  severity: 'SLOW' | 'WARNING' | 'CRITICAL';
  createdAt: string;
};
export type BackendPerformanceLogParams = {
  page?: number;
  size?: number;
  sort?: string;
  minDurationMs?: number;
  severity?: string;
  search?: string;
};
export type RetentionRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type RetentionCaseStatus = 'OPEN' | 'IN_PROGRESS' | 'RENEWED' | 'CHURNED' | 'CLOSED';
export type RetentionRiskType = 'INACTIVE' | 'LOW_SESSION' | 'EXPIRING_SOON' | 'LOW_RATING' | 'FREQUENT_CANCELLATION' | 'NO_SHOW' | 'EXPIRED_NOT_RENEWED';
export type FollowUpType = 'CALL' | 'IN_PERSON' | 'ZALO' | 'OTHER';
export type FollowUpResult = 'CONTACTED' | 'CALL_BACK' | 'INTERESTED' | 'RENEWED' | 'NOT_INTERESTED' | 'NO_RESPONSE';
export type BackendRetentionRisk = {
  id: string;
  type: RetentionRiskType;
  score: number;
  label: string;
  detectedAt: string;
  metadata?: string | null;
};
export type BackendCustomerFollowUp = {
  id: string;
  retentionCaseId: string;
  customerId: string;
  staffId: string;
  staffName: string;
  type: FollowUpType;
  result: FollowUpResult;
  note?: string | null;
  nextFollowUpAt?: string | null;
  createdAt: string;
};
export type BackendRetentionCase = {
  id: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  phone: string;
  customerPackageId: string;
  packageName: string;
  packageStatus: string;
  totalSessions: number;
  completedSessions: number;
  remainingSessions: number;
  checkInsLast30Days?: number | null;
  cancelledBookingsLast30Days?: number | null;
  noShowBookingsLast30Days?: number | null;
  lastCheckInAt?: string | null;
  expiresAt?: string | null;
  coachId?: string | null;
  coachName?: string | null;
  riskScore: number;
  riskLevel: RetentionRiskLevel;
  status: RetentionCaseStatus;
  primaryRiskReason?: RetentionRiskType | null;
  followUpStatus: string;
  openedAt: string;
  updatedAt: string;
  risks: BackendRetentionRisk[];
  followUps: BackendCustomerFollowUp[];
};
export type BackendRetentionDashboard = {
  kpis: {
    retentionRate: number;
    atRiskCustomers: number;
    expiringSoon: number;
    renewedThisMonth: number;
    churned: number;
  };
  cases: BackendRetentionCase[];
};

export type BackendPackagePlan = {
  id: string;
  code: string;
  name: string;
  priceVnd: number;
  capacity: number;
  totalSessions: number;
  displayOrder?: number;
  status?: 'ACTIVE' | 'INACTIVE' | string;
};
export type BackendPackagePlanInput = {
  code: string;
  name: string;
  priceVnd: number;
  capacity: number;
  totalSessions: number;
  displayOrder: number;
  active: boolean;
};

export type BackendNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  targetType?: string | null;
  targetId?: string | null;
  readAt?: string | null;
  createdAt: string;
};
export type BackendUserSummary = {
  id: string;
  phone: string;
  displayName: string;
  avatarUrl?: string | null;
  roles: string[];
};
export type BackendRoomType = 'DIRECT' | 'GROUP';
export type BackendRoomRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type BackendRoom = {
  id: string;
  type: BackendRoomType;
  name?: string | null;
  ownerId?: string | null;
  createdAt?: string | null;
  lastMessage?: string | null;
  lastMessageAt?: string | null;
  unreadCount?: number;
};
export type BackendRoomMember = {
  id: string;
  roomId: string;
  userId: string;
  role: BackendRoomRole;
  joinedAt?: string | null;
};
export type BackendMessage = {
  id: string;
  roomId: string;
  senderId: string;
  content: string;
  createdAt?: string | null;
};
export type BackendCoachChangeRequest = {
  id: string;
  coachId: string;
  coachName: string;
  branchId: string;
  type: CoachChangeRequestType;
  targetEmploymentType?: CoachEmploymentType | null;
  startsAt?: string | null;
  endsAt?: string | null;
  reason: string;
  status: CoachChangeRequestStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewReason?: string | null;
  createdAt: string;
  affectedSessions?: Array<{
    id: string;
    scheduleWeekId: string;
    planCode: string;
    capacity: number;
    startsAt: string;
    endsAt: string;
    status: string;
    bookings: Array<{
      id: string;
      customerId: string;
      customerName: string;
      planCode: string;
      status: string;
    }>;
  }>;
};
export type BackendOperationSettings = {
  branchId: string;
  gymName: string;
  phone?: string | null;
  address?: string | null;
  openingStart: string;
  openingEnd: string;
  bookingLockMinutes: number;
  noShowDeductsSession: boolean;
  publishAnytime: boolean;
  publishDayOffset: number | null;
  publishStartTime: string | null;
  publishEndTime: string | null;
  packageTransferFeeVnd: number;
};
export type BackendAdminAccount = {
  id: string;
  phone: string;
  role: 'ADMIN' | 'RECEPTIONIST';
  branchIds: string[];
  permissions: string[];
  status: string;
};
export type BackendCustomer = {
  id: string;
  userAccountId: string;
  branchId: string;
  phone: string;
  fullName: string;
  dateOfBirth?: string | null;
  address?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  healthProfile?: {
    medicalConditions?: string | null;
    injuryHistory?: string | null;
    healthNote?: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
};
export type BackendPage<T> = {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
};

const SESSION_KEY = 'women-gym-admin-session';
const ADMIN_DEVICE_ID = 'women-gym-admin-web';
const SESSION_EXPIRED_EVENT = 'women-gym-admin-session-expired';
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080';
let refreshPromise: Promise<AuthSession> | null = null;

export const api = axios.create({
  // Do not append /api: the Spring Boot controllers are rooted at /auth, /customers, ...
  baseURL: API_URL,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
});

export function getStoredSession(): AuthSession | null {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function saveSession(session: AuthSession | null) {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
    return;
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

api.interceptors.request.use((config) => {
  const token = getStoredSession()?.accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401 || !error.config) {
      return Promise.reject(error);
    }
    const original = error.config as typeof error.config & { _sessionRetry?: boolean };
    const session = getStoredSession();
    if (
      original._sessionRetry
      || original.url?.includes('/auth/refresh')
      || original.url?.includes('/auth/otp/')
      || !session?.refreshToken
    ) {
      saveSession(null);
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      return Promise.reject(error);
    }
    original._sessionRetry = true;
    try {
      refreshPromise ??= axios.post<ApiEnvelope<AuthSession>>(
        `${API_URL}/auth/refresh`,
        { refreshToken: session.refreshToken, deviceId: ADMIN_DEVICE_ID },
        { headers: { 'Content-Type': 'application/json' }, timeout: 10_000 },
      ).then((response) => {
        if (!response.data.success) throw new Error(response.data.message);
        saveSession(response.data.data);
        return response.data.data;
      }).finally(() => {
        refreshPromise = null;
      });
      const refreshed = await refreshPromise;
      original.headers.Authorization = `Bearer ${refreshed.accessToken}`;
      return api.request(original);
    } catch (refreshError) {
      saveSession(null);
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      return Promise.reject(refreshError);
    }
  },
);

export function onSessionExpired(listener: () => void) {
  window.addEventListener(SESSION_EXPIRED_EVENT, listener);
  return () => window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
}

export function apiErrorMessage(error: unknown) {
  if (axios.isAxiosError<ApiEnvelope<unknown>>(error)) {
    return error.response?.data?.message ?? error.message;
  }
  return 'Không thể kết nối Backend. Kiểm tra VITE_API_URL và server Spring Boot.';
}

async function unwrap<T>(request: Promise<{ data: ApiEnvelope<T> }>): Promise<T> {
  const response = await request;
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}

export const backend = {
  login: (phone: string, password: string | null, deviceId = ADMIN_DEVICE_ID) =>
    unwrap<AuthSession>(api.post('/auth/login', { phone, password, deviceId })),
  changePassword: (currentPassword: string | null, newPassword: string) =>
    unwrap<void>(api.post('/auth/password/change', { currentPassword, newPassword })),
  requestOtp: (phone: string, deviceId: string) =>
    unwrap<{ challengeId: string; expiresAt: string; resendAvailableAt: string }>(api.post('/auth/otp/request', { phone, deviceId })),
  verifyOtp: (challengeId: string, code: string, deviceId: string) =>
    unwrap<AuthSession>(api.post('/auth/otp/verify', { challengeId, code, deviceId })),
  refresh: (refreshToken: string, deviceId = ADMIN_DEVICE_ID) =>
    unwrap<AuthSession>(api.post('/auth/refresh', { refreshToken, deviceId })),
  logout: (refreshToken: string) =>
    unwrap<void>(api.post('/auth/logout', { refreshToken })),
  logoutAll: () => unwrap<void>(api.post('/auth/logout-all')),
  me: () => unwrap<{ id: string; phone: string; roles: string[] }>(api.get('/me')),
  userSummaries: (ids: string[]) =>
    ids.length
      ? unwrap<BackendUserSummary[]>(api.get('/users/summaries', { params: { ids: ids.join(',') } }))
      : Promise.resolve([]),
  notifications: () => unwrap<BackendNotification[]>(api.get('/me/notifications')),
  markNotificationRead: (notificationId: string) =>
    unwrap<BackendNotification>(api.patch(`/me/notifications/${notificationId}/read`)),
  markAllNotificationsRead: () => unwrap<void>(api.patch('/me/notifications/read-all')),
  ensureAdminChatRooms: () =>
    unwrap<{ processed: number }>(api.post('/admin/chat/ensure-default-rooms')),
  rooms: (userId: string) =>
    unwrap<BackendRoom[]>(api.get(`/rooms/user/${userId}`)),
  roomMembers: (roomId: string) =>
    unwrap<BackendRoomMember[]>(api.get(`/rooms/${roomId}/members`)),
  messages: (roomId: string) =>
    unwrap<BackendMessage[]>(api.get(`/messages/${roomId}`)),
  messagesPage: (roomId: string, userId: string, page: number, size: number) =>
    unwrap<BackendPage<BackendMessage>>(api.get(`/messages/${roomId}`, {
      params: {
        userId,
        page: Number.isFinite(page) ? page : 0,
        size: Number.isFinite(size) ? size : 30,
      },
    })),
  sendMessage: (roomId: string, senderId: string, content: string) =>
    unwrap<BackendMessage>(api.post(`/messages/${roomId}`, { senderId, content })),
  markRoomRead: (roomId: string, userId: string) =>
    unwrap<void>(api.post(`/messages-read/rooms/${roomId}/read`, undefined, { params: { userId } })),
  branches: () => unwrap<Array<{ id: string; code: string; name: string; status: string }>>(api.get('/admin/branches')),
  createBranch: (payload: { code: string; name: string; address?: string; phone?: string }) =>
    unwrap<{ id: string; code: string; name: string; address?: string | null; phone?: string | null; status: string }>(
      api.post('/admin/branches', payload),
    ),
  createAdmin: (payload: { phone: string; role?: 'ADMIN' | 'RECEPTIONIST'; branchIds: string[]; permissions: Array<'MANAGE_BRANCHES' | 'MANAGE_ADMINS' | 'VIEW_ALL_BRANCHES'> }) =>
    unwrap<BackendAdminAccount>(
      api.post('/admin/accounts', payload),
    ),
  adminAccounts: (role?: 'ADMIN' | 'RECEPTIONIST') =>
    unwrap<BackendAdminAccount[]>(api.get('/admin/accounts', { params: role ? { role } : {} })),
  operationSettings: (branchId: string) =>
    unwrap<BackendOperationSettings>(
      api.get(`/admin/branches/${branchId}/operation-settings`),
    ),
  updateOperationSettings: (branchId: string, payload: { openingStart: string; openingEnd: string; publishAnytime: boolean; publishDayOffset: number | null; publishStartTime: string | null; publishEndTime: string | null; packageTransferFeeVnd?: number }) =>
    unwrap<BackendOperationSettings>(
      api.put(`/admin/branches/${branchId}/operation-settings`, payload),
    ),
  updatePackageTransferFee: (branchId: string, packageTransferFeeVnd: number) =>
    unwrap<BackendOperationSettings>(
      api.patch(`/admin/branches/${branchId}/operation-settings/package-transfer-fee`, { packageTransferFeeVnd }),
    ),
  customers: (branchId: string, query = '', page = 0, size = 100) =>
    unwrap<BackendPage<BackendCustomer>>(
      api.get('/customers', {
        params: {
          branchId,
          page,
          size,
          sort: 'createdAt,desc',
          ...(query ? { query } : {}),
        },
      }),
    ),
  createCustomer: (payload: { branchId: string; phone: string; fullName: string; dateOfBirth: string; address?: string; medicalConditions?: string; injuryHistory?: string; healthNote?: string }) =>
    unwrap<{ id: string; phone: string; fullName: string; status: string; createdAt: string }>(api.post('/customers', payload)),
  updateCustomerStatus: (customerId: string, status: 'ACTIVE' | 'INACTIVE', reason: string) =>
    unwrap<{ id: string; phone: string; fullName: string; status: string; createdAt: string }>(
      api.patch(`/customers/${customerId}`, { status, reason }),
    ),
  customerPackages: (customerId: string) => unwrap<BackendCustomerPackage[]>(api.get(`/customers/${customerId}/packages`)),
  updateCustomerPackageStatus: (customerPackageId: string, status: 'ACTIVE' | 'PAUSED', reason: string) =>
    unwrap<{ id: string; status: string }>(
      api.patch(`/customer-packages/${customerPackageId}/status`, { status, reason }),
    ),
  transferCustomerPackage: (customerPackageId: string, payload: { targetCustomerId?: string; targetPhone?: string; targetFullName?: string; feeVnd: number; paymentMethod: 'CASH' | 'BANK_TRANSFER'; paymentReference?: string; note: string }) =>
    unwrap<BackendCustomerPackage>(
      api.post(`/customer-packages/${customerPackageId}/transfer`, payload),
    ),
  createCustomerPackage: (customerId: string, idempotencyKey: string, payload: { packagePlanId: string; amountVnd: number; paymentMethod: 'CASH' | 'BANK_TRANSFER'; paymentReference?: string; initialMeasurement: Record<string, number | null>; goal: { note: string } }) =>
    unwrap<BackendCustomerPackage>(api.post(`/customers/${customerId}/packages`, payload, { headers: { 'Idempotency-Key': idempotencyKey } })),
  packagePlans: () => unwrap<BackendPackagePlan[]>(api.get('/package-plans')),
  adminPackagePlans: () => unwrap<BackendPackagePlan[]>(api.get('/package-plans/admin')),
  createPackagePlan: (input: BackendPackagePlanInput) =>
    unwrap<BackendPackagePlan>(api.post('/package-plans/admin', input)),
  updatePackagePlan: (id: string, input: BackendPackagePlanInput) =>
    unwrap<BackendPackagePlan>(api.put(`/package-plans/admin/${id}`, input)),
  deletePackagePlan: (id: string) =>
    unwrap<void>(api.delete(`/package-plans/admin/${id}`)),
  coaches: (branchId: string) => unwrap<BackendCoach[]>(api.get('/coaches', { params: { branchId } })),
  createCoach: (payload: { branchId: string; phone: string; fullName: string; employmentType: 'FULL_TIME' | 'PART_TIME' }) =>
    unwrap<BackendCoach>(api.post('/coaches', payload)),
  updateCoach: (coachId: string, payload: { fullName?: string; employmentType?: 'FULL_TIME' | 'PART_TIME'; status?: 'ACTIVE' | 'INACTIVE' }) =>
    unwrap<BackendCoach>(api.patch(`/coaches/${coachId}`, payload)),
  coachSchedule: (coachId: string, from: string, to: string) => unwrap<Array<{ id: string; startsAt: string; endsAt: string; type: string; reason?: string | null }>>(api.get(`/coaches/${coachId}/schedule`, { params: { from, to } })),
  bookingDemands: (branchId: string, scheduleWeekId: string) =>
    unwrap<BackendBookingDemand[]>(
      api.get('/booking-demands', { params: { branchId, scheduleWeekId } }),
    ),
  scheduleWeeks: (branchId: string) => unwrap<BackendScheduleWeek[]>(api.get('/schedule-weeks', { params: { branchId } })),
  scheduleOperations: (scheduleWeekId: string) => unwrap<BackendScheduleOperations>(api.get(`/schedule-weeks/${scheduleWeekId}/operations`)),
  createClassSessions: (scheduleWeekId: string, payload: { startsAt: string; planCode: string; planCapacity: number; classCount: number }) => unwrap<BackendClassSession[]>(api.post(`/schedule-weeks/${scheduleWeekId}/sessions`, payload)),
  createSupplementalClass: (scheduleWeekId: string, idempotencyKey: string, payload: { startsAt: string; planCode: string; planCapacity: number; coachId: string; reason: string }) => unwrap<BackendClassSession>(api.post(`/schedule-weeks/${scheduleWeekId}/supplemental-sessions`, payload, { headers: { 'Idempotency-Key': idempotencyKey } })),
  assignClassCoach: (classSessionId: string, coachId: string) => unwrap<BackendClassSession>(api.put(`/class-sessions/${classSessionId}/coach`, { coachId })),
  unassignClassCoach: (classSessionId: string) => unwrap<BackendClassSession>(api.delete(`/class-sessions/${classSessionId}/coach`)),
  publishSchedule: (scheduleWeekId: string, idempotencyKey: string) => unwrap<{ scheduleWeekId: string; status: string; publishedAt: string; sessionCount: number; assignedBookingCount: number }>(api.post(`/schedule-weeks/${scheduleWeekId}/publish`, undefined, { headers: { 'Idempotency-Key': idempotencyKey } })),
  reopenClass: (classSessionId: string, reason: string) => unwrap<{ classSessionId: string; status: string; completedCount: number; noShowCount: number }>(api.post(`/class-sessions/${classSessionId}/reopen`, { reason })),
  finalAssessments: (branchId: string) => unwrap<BackendFinalAssessmentQueueItem[]>(api.get('/admin/final-assessments', { params: { branchId } })),
  assignFinalAssessmentCoach: (customerPackageId: string, coachId: string) =>
    unwrap<BackendFinalAssessment>(
      api.put(`/customer-packages/${customerPackageId}/final-assessment/assignee`, { coachId }),
    ),
  reviewFinalAssessment: (customerPackageId: string, decision: 'APPROVE' | 'REJECT', reason?: string) => unwrap<BackendFinalAssessment>(api.post(`/customer-packages/${customerPackageId}/final-assessment/review`, { decision, reason })),
  report: (params: Record<string, string>) => unwrap<BackendAdminReport>(api.get('/admin/reports', { params })),
  reportDrillDown: (params: Record<string, string>) =>
    unwrap<BackendReportSourceRow[]>(api.get('/admin/reports/drill-down', { params })),
  auditLogs: (branchId: string) =>
    unwrap<BackendAuditLog[]>(api.get('/admin/audit-logs', { params: { branchId } })),
  errorLogs: (params: BackendErrorLogParams) =>
    unwrap<BackendPage<BackendErrorLogListItem>>(api.get('/admin/error-logs', { params })),
  errorLog: (id: string) =>
    unwrap<BackendErrorLogDetail>(api.get(`/admin/error-logs/${id}`)),
  deleteErrorLog: (id: string) =>
    unwrap<void>(api.delete(`/admin/error-logs/${id}`)),
  /** GET /admin/performance-logs?minDurationMs=N&severity=S&search=Q&page=P&size=S&sort=createdAt,desc */
  performanceLogs: (params: BackendPerformanceLogParams) =>
    unwrap<BackendPage<BackendPerformanceLog>>(
      api.get('/admin/performance-logs', { params }),
    ),
  /** GET /admin/performance-logs/severity/{severity}?page=P&size=S&sort=createdAt,desc */
  performanceLogsBySeverity: (severity: string, params: Omit<BackendPerformanceLogParams, 'minDurationMs'>) =>
    unwrap<BackendPage<BackendPerformanceLog>>(
      api.get(`/admin/performance-logs/severity/${severity}`, { params }),
    ),
  coachChangeRequests: (branchId: string) =>
    unwrap<BackendCoachChangeRequest[]>(
      api.get('/admin/coach-change-requests', { params: { branchId } }),
    ),
  reviewCoachChangeRequest: (
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
    reason: string,
  ) =>
    unwrap<BackendCoachChangeRequest>(
      api.post(`/admin/coach-change-requests/${requestId}/review`, {
        decision,
        reason,
      }),
    ),
  retentionDashboard: (branchId: string) =>
    unwrap<BackendRetentionDashboard>(
      api.get('/admin/crm/retention', { params: { branchId } }),
    ),
  retentionCase: (caseId: string) =>
    unwrap<BackendRetentionCase>(api.get(`/admin/crm/retention/${caseId}`)),
  createRetentionFollowUp: (
    caseId: string,
    payload: {
      type: FollowUpType;
      result: FollowUpResult;
      note?: string;
      nextFollowUpAt?: string | null;
    },
  ) =>
    unwrap<BackendCustomerFollowUp>(
      api.post(`/admin/crm/retention/${caseId}/follow-ups`, payload),
    ),
};
