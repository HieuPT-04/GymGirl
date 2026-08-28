import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import type {
  BodyMeasurement,
  BookingStatus,
  ApiClassSessionStatus,
  ApiCoachStatus,
  CoachChangeRequestStatus,
  CoachChangeRequestType,
  CoachEmploymentType,
  CustomerPackageStatus,
  CustomerSlotState,
  FinalAssessmentStatus,
  PackagePlanCode,
  ScheduleWeekStatus,
} from "@women-gym/contracts";

type ApiEnvelope<T> = {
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

function idempotencyKey(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
export type BackendMe = { id: string; phone: string; roles: string[]; passwordChangeRequired: boolean };
export type BackendUserSummary = {
  id: string;
  phone: string;
  displayName: string;
  avatarUrl?: string | null;
  roles: string[];
};
export type BackendUserPresence = {
  userId: string;
  online: boolean;
  lastSeenAt?: string | null;
};
export type BackendMeasurement = BodyMeasurement;
export type BackendCustomerPackage = {
  id: string;
  planCode: PackagePlanCode;
  planName: string;
  capacity: number;
  totalSessions: number;
  completedSessions: number;
  remainingSessions: number;
  status: CustomerPackageStatus;
  activatedAt?: string | null;
  createdAt?: string | null;
  initialMeasurement?: BackendMeasurement | null;
  goal?: { note?: string | null } | null;
};
export type BackendCustomerProfile = {
  customer: {
    id: string;
    fullName: string;
    phone: string;
    dateOfBirth?: string | null;
    status: string;
    healthProfile?: {
      medicalConditions?: string | null;
      injuryHistory?: string | null;
      healthNote?: string | null;
    } | null;
  };
  currentPackage?: BackendCustomerPackage | null;
  packageHistory: BackendCustomerPackage[];
  finalAssessments?: BackendFinalAssessment[];
};

export type OtpChallenge = {
  challengeId: string;
  expiresAt: string;
  resendAvailableAt: string;
};
export type BackendBooking = {
  id: string;
  scheduleWeekId: string;
  customerPackageId: string;
  classSessionId?: string | null;
  coachId?: string | null;
  coachName?: string | null;
  planCode: PackagePlanCode;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
};
export type BackendScheduleSlot = {
  startsAt: string;
  endsAt: string;
  bookingId?: string;
  bookingStatus?: BackendBooking["status"];
  state: CustomerSlotState;
  message: string;
  remainingCapacity?: number;
  registrationLocked: boolean;
};
export type BackendSchedule = {
  scheduleWeekId: string;
  week: "CURRENT" | "NEXT";
  weekStart: string;
  status: ScheduleWeekStatus;
  planCode: PackagePlanCode;
  slots: BackendScheduleSlot[];
};
export type BackendScheduleWeek = {
  id: string;
  branchId: string;
  weekStart: string;
  weekEnd: string;
  status: ScheduleWeekStatus;
  publishedAt?: string | null;
};
export type BackendCurrentScheduleWeeks = {
  current?: BackendScheduleWeek | null;
  next?: BackendScheduleWeek | null;
};
export type BackendCoachClassBooking = {
  id: string;
  customerId: string;
  customerPackageId: string;
  customerName: string;
  status: BackendBooking["status"];
};
export type BackendCoachClass = {
  id: string;
  scheduleWeekId: string;
  planCode: PackagePlanCode;
  capacity: number;
  startsAt: string;
  endsAt: string;
  status: ApiClassSessionStatus;
  bookings: BackendCoachClassBooking[];
};
export type BackendFinalAssessment = {
  id: string;
  customerPackageId: string;
  status: FinalAssessmentStatus;
  comment?: string | null;
  initialMeasurement: BackendMeasurement;
  finalMeasurement?: BackendMeasurement | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
};
export type BackendCoachAssessmentQueueItem = {
  customerId: string;
  customerName: string;
  customerPackage: BackendCustomerPackage;
  assessment?: BackendFinalAssessment | null;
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
export type BackendCoachTimeRange = {
  id: string;
  startsAt: string;
  endsAt: string;
  type: "AVAILABLE" | "LEAVE" | string;
  reason?: string | null;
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
  reviewedAt?: string | null;
  reviewReason?: string | null;
  createdAt: string;
  affectedSessions?: unknown[];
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
export type BackendRoomType = "DIRECT" | "GROUP";
export type BackendRoomRole = "OWNER" | "ADMIN" | "MEMBER";
export type BackendRoomInviteStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED";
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
export type BackendRoomInvite = {
  id: string;
  roomId: string;
  inviterId: string;
  invitedUserId: string;
  status: BackendRoomInviteStatus;
  createdAt?: string | null;
  respondedAt?: string | null;
};
export type BackendDirectChatInvite = {
  id: string;
  inviter: BackendUserSummary;
  invitedUser: BackendUserSummary;
  status: BackendRoomInviteStatus;
  createdAt?: string | null;
  respondedAt?: string | null;
};
export type BackendDirectChatInviteAccept = {
  invite: BackendDirectChatInvite;
  room: BackendRoom;
};
export type BackendMessage = {
  id: string;
  roomId: string;
  senderId: string;
  content: string;
  createdAt?: string | null;
};
export type BackendMessageRead = {
  id: string;
  messageId: string;
  userId: string;
  readAt?: string | null;
};
export type BackendMessageReaction = {
  id: string;
  messageId: string;
  userId: string;
  reaction: string;
  createdAt?: string | null;
};
export type BackendMessageAttachment = {
  id: string;
  messageId: string;
  url: string;
  fileName?: string | null;
  contentType?: string | null;
  fileSize?: number | null;
};

const SESSION_KEY = "women-gym-api-session-v1";
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:8080";
export const mobileDeviceId = `women-gym-${Platform.OS}`;
let refreshPromise: Promise<AuthSession> | null = null;

export const backendApiUrl = API_URL;

export async function readSession(): Promise<AuthSession | null> {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    await AsyncStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export async function saveSession(session: AuthSession | null) {
  if (!session) return AsyncStorage.removeItem(SESSION_KEY);
  return AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

async function refreshSession(session: AuthSession): Promise<AuthSession> {
  refreshPromise ??= fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      refreshToken: session.refreshToken,
      deviceId: mobileDeviceId,
    }),
  })
    .then(async (response) => {
      const body = (await response.json()) as ApiEnvelope<AuthSession>;
      if (!response.ok || !body.success)
        throw new Error(body.message || "Phiên đăng nhập đã hết hạn");
      await saveSession(body.data);
      return body.data;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

export async function request<T>(
  path: string,
  init: RequestInit = {},
  session?: AuthSession | null,
  retried = false,
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");

  const storedSession = session ? await readSession() : null;
  const activeSession = storedSession ?? session;

  if (activeSession?.accessToken) {
    headers.set("Authorization", `Bearer ${activeSession.accessToken}`);
  }

  let response: Response;

  try {
    console.log("[API] Request:", {
      method: init.method ?? "GET",
      path,
      url: `${API_URL}${path}`,
    });

    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers,
    });
  } catch (error) {
    console.error("[API] Network error:", {
      path,
      error,
    });

    throw new Error(`Không thể kết nối Backend tại ${API_URL}`);
  }

  console.log("[API] Response:", {
    path,
    status: response.status,
    ok: response.ok,
  });

  // ==========================================
  // 401 -> refresh access token
  // ==========================================

  if (
    response.status === 401 &&
    activeSession?.refreshToken &&
    !retried &&
    path !== "/auth/refresh" &&
    !path.startsWith("/auth/otp/")
  ) {
    try {
      console.log("[API] Access token expired. Refreshing...");

      const refreshed = await refreshSession(activeSession);

      return request<T>(path, init, refreshed, true);
    } catch (error) {
      console.error("[API] Refresh token failed:", error);

      await saveSession(null);

      throw error;
    }
  }

  // ==========================================
  // 204 NO CONTENT
  // registerDevice / deregisterDevice / logout...
  // ==========================================

  if (response.status === 204) {
    console.log("[API] Success - no content:", path);

    return undefined as T;
  }

  // ==========================================
  // Đọc response body an toàn
  // ==========================================

  const text = await response.text();

  console.log("[API] Response body:", {
    path,
    hasBody: text.length > 0,
  });

  // Có thể backend trả body rỗng nhưng status 2xx
  if (!text.trim()) {
    if (!response.ok) {
      throw new Error(`Yêu cầu không thành công (${response.status})`);
    }

    return undefined as T;
  }

  // ==========================================
  // Parse JSON
  // ==========================================

  let body: ApiEnvelope<T>;

  try {
    body = JSON.parse(text) as ApiEnvelope<T>;
  } catch (error) {
    console.error("[API] Invalid JSON response:", {
      path,
      status: response.status,
      text,
    });

    throw new Error(`Backend trả dữ liệu không hợp lệ (${response.status})`);
  }

  // ==========================================
  // Backend error
  // ==========================================

  if (!response.ok || !body.success) {
    console.error("[API] Backend error:", {
      path,
      status: response.status,
      message: body.message,
      code: body.code,
    });

    throw new Error(body.message || "Yêu cầu không thành công");
  }

  return body.data;
}

export async function uploadMessageAttachment(
  messageId: string,
  file: {
    uri: string;
    name: string;
    type?: string | null;
  },
  session: AuthSession,
): Promise<BackendMessageAttachment> {
  const activeSession = (await readSession()) ?? session;
  const formData = new FormData();
  formData.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.type ?? "application/octet-stream",
  } as unknown as Blob);

  const response = await fetch(
    `${API_URL}/messages-attach/${encodeURIComponent(messageId)}/attachments/file`,
    {
      method: "POST",
      headers: activeSession?.accessToken
        ? { Authorization: `Bearer ${activeSession.accessToken}` }
        : undefined,
      body: formData,
    },
  );
  const body = (await response.json()) as ApiEnvelope<BackendMessageAttachment>;
  if (!response.ok || !body.success) {
    throw new Error(body.message || "Không upload được attachment.");
  }
  return body.data;
}

export const backend = {
  login: (phone: string, password: string | null, deviceId: string) =>
    request<AuthSession>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ phone, password, deviceId }),
    }),
  changePassword: (currentPassword: string | null, newPassword: string, session: AuthSession) =>
    request<void>(
      "/auth/password/change",
      {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      },
      session,
    ),
  requestOtp: (phone: string, deviceId: string) =>
    request<OtpChallenge>("/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ phone, deviceId }),
    }),
  verifyOtp: (challengeId: string, code: string, deviceId: string) =>
    request<AuthSession>("/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({ challengeId, code, deviceId }),
    }),
  refresh: (refreshToken: string, deviceId = mobileDeviceId) =>
    request<AuthSession>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken, deviceId }),
    }),
  logout: async (refreshToken: string, session: AuthSession) => {
    const activeSession = (await readSession()) ?? session;
    return request<void>(
      "/auth/logout",
      {
        method: "POST",
        body: JSON.stringify({
          refreshToken: activeSession.refreshToken ?? refreshToken,
        }),
      },
      activeSession,
    );
  },
  logoutAll: (session: AuthSession) =>
    request<void>("/auth/logout-all", { method: "POST" }, session),
  me: (session: AuthSession) => request<BackendMe>("/me", {}, session),
  findUserByPhone: (phone: string, session: AuthSession) =>
    request<BackendUserSummary>(
      `/users/search?phone=${encodeURIComponent(phone)}`,
      {},
      session,
    ),
  userSummaries: (ids: string[], session: AuthSession) =>
    request<BackendUserSummary[]>(
      `/users/summaries?ids=${ids.map(encodeURIComponent).join(",")}`,
      {},
      session,
    ),
  presenceHeartbeat: (session: AuthSession) =>
    request<BackendUserPresence>(
      "/users/presence/heartbeat",
      { method: "POST" },
      session,
    ),
  presenceOffline: (session: AuthSession) =>
    request<BackendUserPresence>(
      "/users/presence/offline",
      { method: "POST" },
      session,
    ),
  userPresence: (userId: string, session: AuthSession) =>
    request<BackendUserPresence>(
      `/users/presence/${encodeURIComponent(userId)}`,
      {},
      session,
    ),
  notifications: (session: AuthSession) =>
    request<BackendNotification[]>("/me/notifications", {}, session),
  markNotificationRead: (notificationId: string, session: AuthSession) =>
    request<BackendNotification>(
      `/me/notifications/${notificationId}/read`,
      { method: "PATCH" },
      session,
    ),
  markAllNotificationsRead: (session: AuthSession) =>
    request<void>("/me/notifications/read-all", { method: "PATCH" }, session),
  customerProfile: (session: AuthSession) =>
    request<BackendCustomerProfile>("/me/customer-profile", {}, session),
  schedule: (week: "current" | "next", session: AuthSession) =>
    request<BackendSchedule>(`/me/schedule?week=${week}`, {}, session),
  bookings: (session: AuthSession) =>
    request<BackendBooking[]>("/me/bookings", {}, session),
  createBooking: (startsAt: string, session: AuthSession) =>
    request<BackendBooking>(
      "/me/bookings",
      {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey("mobile-book") },
        body: JSON.stringify({ startsAt }),
      },
      session,
    ),
  cancelBooking: (bookingId: string, session: AuthSession) =>
    request<BackendBooking>(
      `/me/bookings/${bookingId}`,
      { method: "DELETE" },
      session,
    ),
  rescheduleBooking: (
    bookingId: string,
    startsAt: string,
    session: AuthSession,
  ) =>
    request<BackendBooking>(
      `/me/bookings/${bookingId}/reschedule`,
      {
        method: "PATCH",
        headers: {
          "Idempotency-Key": idempotencyKey("mobile-reschedule"),
        },
        body: JSON.stringify({ startsAt }),
      },
      session,
    ),
  coachClasses: (from: string, to: string, session: AuthSession) =>
    request<BackendCoachClass[]>(
      `/me/coach/classes?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      {},
      session,
    ),
  coachProfile: (session: AuthSession) =>
    request<BackendCoach>("/me/coach", {}, session),
  currentScheduleWeeks: (branchId: string, session: AuthSession) =>
    request<BackendCurrentScheduleWeeks>(
      `/schedule-weeks/current?branchId=${encodeURIComponent(branchId)}`,
      {},
      session,
    ),
  coachSchedule: (
    coachId: string,
    from: string,
    to: string,
    session: AuthSession,
  ) =>
    request<BackendCoachTimeRange[]>(
      `/coaches/${coachId}/schedule?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      {},
      session,
    ),
  createCoachAvailability: (
    startsAt: string,
    endsAt: string,
    session: AuthSession,
  ) =>
    request<BackendCoachTimeRange>(
      "/coach-availabilities",
      {
        method: "POST",
        body: JSON.stringify({ startsAt, endsAt }),
      },
      session,
    ),
  deleteCoachAvailability: (availabilityId: string, session: AuthSession) =>
    request<void>(
      `/coach-availabilities/${encodeURIComponent(availabilityId)}`,
      { method: "DELETE" },
      session,
    ),
  coachChangeRequests: (session: AuthSession) =>
    request<BackendCoachChangeRequest[]>(
      "/me/coach/change-requests",
      {},
      session,
    ),
  createCoachChangeRequest: (
    payload: {
      type: "EMPLOYMENT_TYPE" | "LEAVE";
      targetEmploymentType?: "FULL_TIME" | "PART_TIME";
      startsAt?: string;
      endsAt?: string;
      reason: string;
    },
    session: AuthSession,
  ) =>
    request<BackendCoachChangeRequest>(
      "/me/coach/change-requests",
      { method: "POST", body: JSON.stringify(payload) },
      session,
    ),
  recordAttendance: (
    classSessionId: string,
    bookingId: string,
    status: "CHECKED_IN" | "NO_SHOW",
    session: AuthSession,
  ) =>
    request<BackendBooking>(
      `/class-sessions/${classSessionId}/attendance/${bookingId}`,
      { method: "PUT", body: JSON.stringify({ status }) },
      session,
    ),
  closeClass: (classSessionId: string, session: AuthSession) =>
    request(
      `/class-sessions/${classSessionId}/close`,
      {
        method: "POST",
        headers: {
          "Idempotency-Key": idempotencyKey("mobile-close"),
        },
      },
      session,
    ),
  coachFinalAssessments: (session: AuthSession) =>
    request<BackendCoachAssessmentQueueItem[]>(
      "/me/coach/final-assessments",
      {},
      session,
    ),
  submitFinalAssessment: (
    customerPackageId: string,
    values: {
      heightCm: number;
      weightKg: number;
      bodyFatPercentage?: number;
      muscleMassKg?: number;
      bustCm: number;
      waistCm: number;
      hipCm: number;
      comment: string;
    },
    session: AuthSession,
  ) =>
    request<BackendFinalAssessment>(
      `/customer-packages/${customerPackageId}/final-assessment/submit`,
      { method: "POST", body: JSON.stringify(values) },
      session,
    ),
  directChatInvites: (session: AuthSession) =>
    request<BackendDirectChatInvite[]>("/direct-chat-invites/pending", {}, session),
  createDirectChatInvite: (invitedUserId: string, session: AuthSession) =>
    request<BackendDirectChatInvite>(
      "/direct-chat-invites",
      { method: "POST", body: JSON.stringify({ invitedUserId }) },
      session,
    ),
  acceptDirectChatInvite: (inviteId: string, session: AuthSession) =>
    request<BackendDirectChatInviteAccept>(
      `/direct-chat-invites/${encodeURIComponent(inviteId)}/accept`,
      { method: "PATCH" },
      session,
    ),
  rejectDirectChatInvite: (inviteId: string, session: AuthSession) =>
    request<BackendDirectChatInvite>(
      `/direct-chat-invites/${encodeURIComponent(inviteId)}/reject`,
      { method: "PATCH" },
      session,
    ),
  rooms: (userId: string, session: AuthSession) =>
    request<BackendRoom[]>(`/rooms/user/${encodeURIComponent(userId)}`, {}, session),
  roomMembers: (roomId: string, session: AuthSession) =>
    request<BackendRoomMember[]>(`/rooms/${encodeURIComponent(roomId)}/members`, {}, session),
  createDirectRoom: (userA: string, userB: string, session: AuthSession) =>
    request<BackendRoom>(
      "/rooms/direct",
      { method: "POST", body: JSON.stringify({ userA, userB }) },
      session,
    ),
  createGroupRoom: (
    ownerId: string,
    name: string,
    memberIds: string[],
    session: AuthSession,
  ) =>
    request<BackendRoom>(
      "/rooms/group",
      { method: "POST", body: JSON.stringify({ ownerId, name, memberIds }) },
      session,
    ),
  messages: (roomId: string, session: AuthSession) =>
    request<BackendMessage[]>(`/messages/${encodeURIComponent(roomId)}`, {}, session),
  messageAttachments: (messageId: string, session: AuthSession) =>
    request<BackendMessageAttachment[]>(
      `/messages-attach/${encodeURIComponent(messageId)}/attachments`,
      {},
      session,
    ),
  sendMessage: (roomId: string, senderId: string, content: string, session: AuthSession) =>
    request<BackendMessage>(
      `/messages/${encodeURIComponent(roomId)}`,
      { method: "POST", body: JSON.stringify({ senderId, content }) },
      session,
    ),
  markMessageRead: (messageId: string, userId: string, session: AuthSession) =>
    request<BackendMessageRead>(
      `/messages-read/${encodeURIComponent(messageId)}/read?userId=${encodeURIComponent(userId)}`,
      { method: "POST" },
      session,
    ),
  markRoomRead: (roomId: string, userId: string, session: AuthSession) =>
    request<void>(
      `/messages-read/rooms/${encodeURIComponent(roomId)}/read?userId=${encodeURIComponent(userId)}`,
      { method: "POST" },
      session,
    ),
  addReaction: (
    messageId: string,
    userId: string,
    reaction: string,
    session: AuthSession,
  ) =>
    request<BackendMessageReaction>(
      `/messages-reaction/${encodeURIComponent(messageId)}/reactions?userId=${encodeURIComponent(userId)}&reaction=${encodeURIComponent(reaction)}`,
      { method: "POST" },
      session,
    ),
  addAttachment: (
    messageId: string,
    attachment: {
      url: string;
      fileName?: string;
      contentType?: string;
      fileSize?: number;
    },
    session: AuthSession,
  ) =>
    request<BackendMessageAttachment>(
      `/messages-attach/${encodeURIComponent(messageId)}/attachments`,
      { method: "POST", body: JSON.stringify(attachment) },
      session,
    ),
};
