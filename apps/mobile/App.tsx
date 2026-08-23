import { useEffect, useState } from "react";
import {
  configureNotifications,
  getPushDeviceToken,
} from "./src/services/firebaseNotificationService";
import { registerDevice, deregisterDevice } from "./src/services/api/deviceApi";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar as NativeStatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { NavGlyph, PressScale } from "./src/components/Primitives";
import {
  HistoryBooking,
  FinalAssessment,
  ClassSessionHistory,
  PtEmploymentChangeRequest,
  PtEmploymentType,
  PtScheduleChangeRequest,
  PtWorkSchedule,
  Measurement,
  ScheduleBooking,
  TrainingSlot,
  weekDays,
} from "./src/data";
import { BookingScreen } from "./src/screens/BookingScreen";
import { CustomerAccountScreen } from "./src/screens/CustomerAccountScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import {
  PtAccountScreen,
  PtAssessmentScreen,
  PtClassesScreen,
  PtScheduleScreen,
} from "./src/screens/PtScreens";
import { ProgressScreen } from "./src/screens/ProgressScreen";
import { RoleSelectScreen } from "./src/screens/RoleSelectScreen";
import { OtpLoginScreen } from "./src/screens/OtpLoginScreen";
import { ScheduleScreen } from "./src/screens/ScheduleScreen";
import {
  AuthSession,
  BackendBooking,
  BackendCoach,
  BackendCoachAssessmentQueueItem,
  BackendCoachClass,
  BackendCoachTimeRange,
  BackendCustomerProfile,
  BackendFinalAssessment,
  BackendNotification,
  BackendScheduleSlot,
  backend,
  readSession,
  saveSession,
} from "./src/services/backendApi";
import { backendRoleFor } from "./src/domain/roles";
import { colors, fonts, radii, shadow } from "./src/theme";

type Role = "customer" | "pt";
type CustomerTabKey = "home" | "book" | "calendar" | "progress" | "account";
type PtTabKey = "ptSchedule" | "ptClasses" | "ptAssessment" | "ptAccount";
type TabKey = CustomerTabKey | PtTabKey;
type GlyphKey = "home" | "book" | "calendar" | "progress";
type TabItem = {
  key: TabKey;
  label: string;
  glyph: GlyphKey;
  activeKeys?: TabKey[];
};
type NotificationItem = {
  id: string;
  title: string;
  body: string;
  time: string;
  unread?: boolean;
};
const packageTypeFromApi = (planCode: string): TrainingSlot["packageType"] => {
  if (planCode === "GROUP_1_TO_5") return "GROUP_1_5";
  if (planCode === "SMALL_GROUP_1_TO_2") return "SEMI_PRIVATE_1_2";
  return "PRIVATE_1_1";
};
const capacityFromPlanCode = (planCode: string) => {
  if (planCode === "GROUP_1_TO_5") return 5;
  if (planCode === "SMALL_GROUP_1_TO_2") return 2;
  return 1;
};
const vietnamDateParts = (value: string) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(new Date(value));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return { date: get("day"), month: get("month"), year: get("year") };
};
const vietnamTime = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
const vietnamIsoDate = (value: string) => {
  const parts = vietnamDateParts(value);
  return `${parts.year}-${parts.month}-${parts.date}`;
};
const availabilityScheduleFromApi = (
  ranges: Array<{ startsAt: string; endsAt: string; type: string }>,
): PtWorkSchedule =>
  ranges
    .filter((range) => range.type === "AVAILABLE")
    .reduce<PtWorkSchedule>((schedule, range) => {
      const day = new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        weekday: "long",
      }).format(new Date(range.startsAt));
      const label = `${vietnamTime(range.startsAt)} — ${vietnamTime(range.endsAt)}`;
      schedule[day] = Array.from(
        new Set([...(schedule[day] ?? []), label]),
      ).sort();
      return schedule;
    }, {});
const availabilityInstant = (fullDate: string, time: string) => {
  const [day, month, year] = fullDate.split(".");
  return new Date(`${year}-${month}-${day}T${time}:00+07:00`).toISOString();
};
const daysFromWeekStart = (weekStart: string) => {
  const labels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const fullLabels = [
    "Thứ Hai",
    "Thứ Ba",
    "Thứ Tư",
    "Thứ Năm",
    "Thứ Sáu",
    "Thứ Bảy",
    "Chủ Nhật",
  ];
  const start = new Date(`${weekStart}T12:00:00+07:00`);
  return labels.map((label, index) => {
    const date = new Date(start.getTime() + index * 24 * 60 * 60 * 1000);
    const parts = vietnamDateParts(date.toISOString());
    const isoDate = `${parts.year}-${parts.month}-${parts.date}`;
    return {
      id: `day-${isoDate}`,
      label,
      fullLabel: fullLabels[index],
      date: parts.date,
      fullDate: `${parts.date}.${parts.month}.${parts.year}`,
    };
  });
};
const bookingFromApi = (booking: BackendBooking): ScheduleBooking => {
  const date = vietnamDateParts(booking.startsAt);
  const start = vietnamTime(booking.startsAt);
  const end = vietnamTime(booking.endsAt);
  const rawStatus = booking.status;
  const hasAssignedClass = Boolean(booking.classSessionId);
  return {
    id: booking.id,
    classSessionId: booking.classSessionId ?? undefined,
    customerName: "Tôi",
    slotId: booking.startsAt,
    date: date.date,
    fullDate: `${date.date}.${date.month}.${date.year}`,
    month: `THÁNG ${Number(date.month)}`,
    day: new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      weekday: "long",
    }).format(new Date(booking.startsAt)),
    time: `${start} — ${end}`,
    room: hasAssignedClass ? "PT đã được phân" : "Đang sắp xếp PT",
    coach: booking.coachName
      ? `PT ${booking.coachName}`
      : hasAssignedClass
        ? "Đang cập nhật thông tin PT"
        : "PT sẽ được thông báo",
    status: hasAssignedClass ? "Đã xác nhận" : "Đã đăng ký",
    rawStatus,
    packageType: packageTypeFromApi(booking.planCode),
    packageImpact: "Dữ liệu đồng bộ từ hệ thống",
    checkInWindow: `${start} — ${end}`,
  };
};
const coachClassBookingsFromApi = (
  coachClass: BackendCoachClass,
): ScheduleBooking[] => {
  const date = vietnamDateParts(coachClass.startsAt);
  const start = vietnamTime(coachClass.startsAt);
  const end = vietnamTime(coachClass.endsAt);
  return coachClass.bookings.map((booking) => ({
    id: booking.id,
    classSessionId: coachClass.id,
    customerName: booking.customerName,
    slotId: coachClass.startsAt,
    date: date.date,
    fullDate: `${date.date}.${date.month}.${date.year}`,
    month: `THÁNG ${Number(date.month)}`,
    day: new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      weekday: "long",
    }).format(new Date(coachClass.startsAt)),
    time: `${start} — ${end}`,
    room: "Lớp đã được phân",
    coach: "PT đang đăng nhập",
    status: "Đã xác nhận",
    rawStatus: booking.status,
    packageType: packageTypeFromApi(coachClass.planCode),
    packageImpact: "Dữ liệu lớp đồng bộ từ hệ thống",
    checkInWindow: `${start} — ${end}`,
  }));
};
const finalAssessmentFromApi = (
  item: BackendCoachAssessmentQueueItem,
): FinalAssessment => {
  const initial = item.customerPackage.initialMeasurement;
  const finalMeasurement = item.assessment?.finalMeasurement;
  return {
    id: item.customerPackage.id,
    customerName: item.customerName,
    initials: item.customerName
      .split(/\s+/)
      .map((part) => part[0])
      .slice(-2)
      .join("")
      .toUpperCase(),
    packageName: item.customerPackage.planName,
    totalSessions: item.customerPackage.totalSessions,
    status:
      item.assessment?.status === "APPROVED"
        ? "COMPLETED"
        : item.assessment?.status === "SUBMITTED"
          ? "SUBMITTED"
          : "AWAITING_ASSESSMENT",
    initial: {
      weight: Number(initial?.weightKg ?? 0),
      bodyFat: Number(initial?.bodyFatPercentage ?? 0),
      muscle: Number(initial?.muscleMassKg ?? 0),
      chest: Number(initial?.bustCm ?? 0),
      waist: Number(initial?.waistCm ?? 0),
      hip: Number(initial?.hipCm ?? 0),
      height: Number(initial?.heightCm ?? 0),
    },
    final: finalMeasurement
      ? {
          weight: Number(finalMeasurement.weightKg ?? 0),
          bodyFat: Number(finalMeasurement.bodyFatPercentage ?? 0),
          muscle: Number(finalMeasurement.muscleMassKg ?? 0),
          chest: Number(finalMeasurement.bustCm ?? 0),
          waist: Number(finalMeasurement.waistCm ?? 0),
          hip: Number(finalMeasurement.hipCm ?? 0),
        }
      : undefined,
    completedAt: item.assessment?.submittedAt ?? undefined,
  };
};
const customerAssessmentFromApi = (
  profile: BackendCustomerProfile,
  assessment: BackendFinalAssessment,
): FinalAssessment | undefined => {
  if (!assessment?.finalMeasurement) return undefined;
  const customerPackage = profile.packageHistory.find(
    (item) => item.id === assessment.customerPackageId,
  );
  const initial = assessment.initialMeasurement;
  const finalMeasurement = assessment.finalMeasurement;
  return {
    id: assessment.id,
    customerName: profile.customer.fullName,
    initials: profile.customer.fullName
      .split(/\s+/)
      .map((part) => part[0])
      .slice(-2)
      .join("")
      .toUpperCase(),
    packageName: customerPackage?.planName ?? "Gói tập",
    totalSessions: customerPackage?.totalSessions ?? 0,
    status: "COMPLETED",
    initial: {
      weight: Number(initial.weightKg ?? 0),
      bodyFat: Number(initial.bodyFatPercentage ?? 0),
      muscle: Number(initial.muscleMassKg ?? 0),
      chest: Number(initial.bustCm ?? 0),
      waist: Number(initial.waistCm ?? 0),
      hip: Number(initial.hipCm ?? 0),
      height: Number(initial.heightCm ?? 0),
    },
    final: {
      weight: Number(finalMeasurement.weightKg ?? 0),
      bodyFat: Number(finalMeasurement.bodyFatPercentage ?? 0),
      muscle: Number(finalMeasurement.muscleMassKg ?? 0),
      chest: Number(finalMeasurement.bustCm ?? 0),
      waist: Number(finalMeasurement.waistCm ?? 0),
      hip: Number(finalMeasurement.hipCm ?? 0),
    },
    completedAt: assessment.submittedAt ?? "Đã duyệt",
  };
};
const customerAssessmentHistoryFromApi = (
  profile: BackendCustomerProfile,
): FinalAssessment[] =>
  (profile.finalAssessments ?? [])
    .slice()
    .sort((left, right) =>
      (right.submittedAt ?? "").localeCompare(left.submittedAt ?? ""),
    )
    .map((assessment) => customerAssessmentFromApi(profile, assessment))
    .filter((assessment): assessment is FinalAssessment => Boolean(assessment));
const customerFinalAssessmentFromApi = (
  profile: BackendCustomerProfile,
): FinalAssessment | undefined => {
  const displayedPackageId =
    profile.currentPackage?.id ?? profile.packageHistory[0]?.id;
  const assessment = profile.finalAssessments?.find(
    (item) => item.customerPackageId === displayedPackageId,
  );
  return assessment
    ? customerAssessmentFromApi(profile, assessment)
    : undefined;
};
const measurementHistoryFromApi = (
  profile: BackendCustomerProfile,
): Measurement[] => {
  const customerPackage = profile.currentPackage ?? profile.packageHistory[0];
  if (!customerPackage?.initialMeasurement) return [];
  const assessment = profile.finalAssessments?.find(
    (item) => item.customerPackageId === customerPackage.id,
  );
  const formatDate = (value?: string | null) => {
    if (!value) return "Ngày bắt đầu";
    const parts = vietnamDateParts(value);
    return `${parts.date}.${parts.month}.${parts.year}`;
  };
  const result: Measurement[] = [
    {
      id: `${customerPackage.id}-initial`,
      date: formatDate(
        customerPackage.activatedAt ?? customerPackage.createdAt,
      ),
      weight: `${Number(customerPackage.initialMeasurement.weightKg ?? 0)} kg`,
      waist: `${Number(customerPackage.initialMeasurement.waistCm ?? 0)} cm`,
      session: "Bắt đầu",
    },
  ];
  if (assessment?.finalMeasurement) {
    result.unshift({
      id: `${customerPackage.id}-final`,
      date: formatDate(assessment.reviewedAt ?? assessment.submittedAt),
      weight: `${Number(assessment.finalMeasurement.weightKg ?? 0)} kg`,
      waist: `${Number(assessment.finalMeasurement.waistCm ?? 0)} cm`,
      session: `Sau ${customerPackage.totalSessions} buổi`,
    });
  }
  return result;
};
const slotFromApi = (
  slot: BackendScheduleSlot,
  planCode: string,
): TrainingSlot => {
  const date = vietnamDateParts(slot.startsAt);
  const total = capacityFromPlanCode(planCode);
  const selectable =
    !slot.registrationLocked &&
    ["BOOKING_OPEN", "AVAILABLE"].includes(slot.state);
  const available = selectable
    ? Math.max(0, slot.remainingCapacity ?? total)
    : 0;
  const availabilityRatio = total ? available / total : 0;
  return {
    id: slot.startsAt,
    fullDate: `${date.date}.${date.month}.${date.year}`,
    time: vietnamTime(slot.startsAt),
    endTime: vietnamTime(slot.endsAt),
    available,
    total,
    status:
      available === 0
        ? "full"
        : availabilityRatio <= 0.4
          ? "busy"
          : "available",
    note: slot.message,
    packageType: packageTypeFromApi(planCode),
    bookingStatus: slot.bookingStatus,
  };
};
const notificationFromApi = (
  notification: BackendNotification,
): NotificationItem => ({
  id: notification.id,
  title: notification.title,
  body: notification.body,
  time: new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(notification.createdAt)),
  unread: !notification.readAt,
});
const isBackendId = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

const customerTabs: TabItem[] = [
  { key: "home", label: "Trang chủ", glyph: "home" },
  {
    key: "calendar",
    label: "Lịch tập",
    glyph: "calendar",
    activeKeys: ["calendar", "book"],
  },
  { key: "progress", label: "Tiến trình", glyph: "progress" },
  { key: "account", label: "Tài khoản", glyph: "book" },
];

const ptTabs: TabItem[] = [
  { key: "ptSchedule", label: "Đăng ký", glyph: "calendar" },
  { key: "ptClasses", label: "Ca của tôi", glyph: "home" },
  { key: "ptAssessment", label: "Đánh giá", glyph: "progress" },
  { key: "ptAccount", label: "Tài khoản", glyph: "book" },
];

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  const [activeTab, setActiveTab] = useState<TabKey>("home");
  const [role, setRole] = useState<Role | null>(null);
  const [pendingRole, setPendingRole] = useState<Role | null>(null);
  const [apiSession, setApiSession] = useState<AuthSession | null>(null);
  const [checkingSavedRole, setCheckingSavedRole] = useState(false);
  const [apiSyncing, setApiSyncing] = useState(false);
  const [apiSyncError, setApiSyncError] = useState<string | null>(null);
  const [syncNonce, setSyncNonce] = useState(0);
  const [customerProfile, setCustomerProfile] =
    useState<BackendCustomerProfile | null>(null);
  const [ptEmploymentType, setPtEmploymentType] =
    useState<PtEmploymentType>("PART_TIME");
  const [ptEmploymentRequest, setPtEmploymentRequest] =
    useState<PtEmploymentChangeRequest | null>(null);
  const [ptScheduleRequest, setPtScheduleRequest] =
    useState<PtScheduleChangeRequest | null>(null);
  const [ptPartTimeSchedule, setPtPartTimeSchedule] = useState<PtWorkSchedule>(
    {},
  );
  const [ptAvailabilityRanges, setPtAvailabilityRanges] = useState<
    BackendCoachTimeRange[]
  >([]);
  const [ptFullTimeUnavailable, setPtFullTimeUnavailable] =
    useState<PtWorkSchedule>({});
  const [week, setWeek] = useState("Tuần này");
  const [bookingDays, setBookingDays] = useState(weekDays);
  const [ptScheduleDays, setPtScheduleDays] = useState(weekDays);
  const [selectedDay, setSelectedDay] = useState("wed");
  const [selectedSlot, setSelectedSlot] = useState<TrainingSlot | null>(null);
  const [scheduleMode, setScheduleMode] = useState("Sắp tới");
  const [modalMode, setModalMode] = useState<
    | "confirm"
    | "success"
    | "cancel"
    | "detail"
    | "assessment"
    | "finalResult"
    | "notifications"
    | null
  >(null);
  const [selectedBooking, setSelectedBooking] =
    useState<ScheduleBooking | null>(null);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<ScheduleBooking | null>(null);
  const [slots, setSlots] = useState<TrainingSlot[]>([]);
  const [upcoming, setUpcoming] = useState<ScheduleBooking[]>([]);
  const [ptAssignedBookings, setPtAssignedBookings] = useState<
    ScheduleBooking[]
  >([]);
  const [ptBackendHistory, setPtBackendHistory] = useState<
    ClassSessionHistory[]
  >([]);
  const [ptProfile, setPtProfile] = useState<BackendCoach | null>(null);
  const [history, setHistory] = useState<HistoryBooking[]>([]);
  const [cancelledBookings, setCancelledBookings] = useState<HistoryBooking[]>(
    [],
  );
  const [noShowBookings, setNoShowBookings] = useState<HistoryBooking[]>([]);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [assessments, setAssessments] = useState<FinalAssessment[]>([]);
  const [selectedAssessment, setSelectedAssessment] =
    useState<FinalAssessment | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [bookingActionPending, setBookingActionPending] = useState(false);
  const usingCustomerBackend = Boolean(apiSession && role === "customer");
  const currentAssessment = customerProfile
    ? customerFinalAssessmentFromApi(customerProfile)
    : undefined;
  const assessmentHistory = customerProfile
    ? customerAssessmentHistoryFromApi(customerProfile)
    : [];
  const modalAssessment = selectedAssessment ?? currentAssessment;
  const backendPackage = customerProfile?.currentPackage ?? null;
  const totalSessions = backendPackage?.totalSessions ?? 0;
  const completedCount = backendPackage?.completedSessions ?? 0;
  const packageStatus = backendPackage?.status ?? "NO_PACKAGE";

  useEffect(() => {
    readSession().then(setApiSession);
  }, []);

  useEffect(() => {
    void configureNotifications();
  }, []);

  useEffect(() => {
    if (!apiSession || role !== "customer") return;
    setApiSyncing(true);
    setApiSyncError(null);
    setCustomerProfile(null);
    setSlots([]);
    setUpcoming([]);
    setHistory([]);
    setCancelledBookings([]);
    setNoShowBookings([]);
    setMeasurements([]);
    setNotifications([]);
    Promise.all([
      backend.customerProfile(apiSession),
      backend.schedule("current", apiSession),
      backend.bookings(apiSession),
      backend.notifications(apiSession),
    ])
      .then(([profile, schedule, bookings, remoteNotifications]) => {
        const days = daysFromWeekStart(schedule.weekStart);
        const currentPackageBookings = profile.currentPackage
          ? bookings.filter(
              (booking) =>
                booking.customerPackageId === profile.currentPackage?.id,
            )
          : [];
        setCustomerProfile(profile);
        setMeasurements(measurementHistoryFromApi(profile));
        setSlots(
          schedule.slots.map((slot) => slotFromApi(slot, schedule.planCode)),
        );
        setBookingDays(days);
        setSelectedDay((current) =>
          days.some((day) => day.id === current) ? current : days[0].id,
        );
        setNotifications(remoteNotifications.map(notificationFromApi));
        setUpcoming(
          currentPackageBookings
            .filter((booking) =>
              ["REGISTERED", "ASSIGNED", "CHECKED_IN"].includes(booking.status),
            )
            .map(bookingFromApi),
        );
        setHistory(
          currentPackageBookings
            .filter((booking) => booking.status === "COMPLETED")
            .map((booking) => {
              const date = vietnamDateParts(booking.startsAt);
              return {
                id: booking.id,
                date: `${date.date}.${date.month}.${date.year}`,
                time: vietnamTime(booking.startsAt),
                result: "Hoàn thành",
                note: "Đồng bộ từ hệ thống",
              };
            }),
        );
        setCancelledBookings(
          currentPackageBookings
            .filter((booking) => booking.status === "CANCELLED")
            .map((booking) => {
              const date = vietnamDateParts(booking.startsAt);
              return {
                id: booking.id,
                date: `${date.date}.${date.month}.${date.year}`,
                time: vietnamTime(booking.startsAt),
                result: "Đã hủy",
                note: "Đồng bộ từ hệ thống",
              };
            }),
        );
        setNoShowBookings(
          currentPackageBookings
            .filter((booking) => booking.status === "NO_SHOW")
            .map((booking) => {
              const date = vietnamDateParts(booking.startsAt);
              return {
                id: booking.id,
                date: `${date.date}.${date.month}.${date.year}`,
                time: vietnamTime(booking.startsAt),
                result: "Không đến",
                note: "Đồng bộ từ hệ thống",
              };
            }),
        );
      })
      .catch((error) => {
        const message =
          error instanceof Error ? error.message : "Vui lòng tải lại.";
        setApiSyncError(message);
        setNotifications([
          {
            id: `sync-error-${Date.now()}`,
            title: "Chưa đồng bộ được dữ liệu",
            body: message,
            time: "Vừa xong",
            unread: true,
          },
        ]);
      })
      .finally(() => setApiSyncing(false));
  }, [apiSession, role, syncNonce]);

  useEffect(() => {
    if (!apiSession || role !== "pt") return;
    setApiSyncing(true);
    setApiSyncError(null);
    setPtAssignedBookings([]);
    setPtBackendHistory([]);
    setPtProfile(null);
    setPtAvailabilityRanges([]);
    setAssessments([]);
    setNotifications([]);
    const now = Date.now();
    const from = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
    const to = new Date(now + 21 * 24 * 60 * 60 * 1000).toISOString();
    Promise.all([
      backend.coachClasses(from, to, apiSession),
      backend.coachFinalAssessments(apiSession),
      backend.coachProfile(apiSession),
      backend.coachChangeRequests(apiSession),
      backend.notifications(apiSession),
    ])
      .then(
        async ([
          classes,
          assessmentQueue,
          coach,
          changeRequests,
          remoteNotifications,
        ]) => {
          const [ranges, scheduleWeeks] = await Promise.all([
            backend.coachSchedule(coach.id, from, to, apiSession),
            backend.currentScheduleWeeks(coach.branchId, apiSession),
          ]);
          const targetWeek = scheduleWeeks.next ?? scheduleWeeks.current;
          if (targetWeek)
            setPtScheduleDays(daysFromWeekStart(targetWeek.weekStart));
          setPtProfile(coach);
          setNotifications(remoteNotifications.map(notificationFromApi));
          setPtEmploymentType(coach.employmentType);
          const pendingEmployment = changeRequests.find(
            (item) =>
              item.status === "PENDING" && item.type === "EMPLOYMENT_TYPE",
          );
          const pendingLeave = changeRequests.find(
            (item) => item.status === "PENDING" && item.type === "LEAVE",
          );
          setPtEmploymentRequest(
            pendingEmployment?.targetEmploymentType
              ? {
                  target: pendingEmployment.targetEmploymentType,
                  status: "PENDING",
                }
              : null,
          );
          setPtScheduleRequest(
            pendingLeave
              ? {
                  id: pendingLeave.id,
                  type: "SHIFT_CHANGE",
                  day: pendingLeave.startsAt
                    ? new Intl.DateTimeFormat("vi-VN", {
                        timeZone: "Asia/Ho_Chi_Minh",
                        weekday: "long",
                      }).format(new Date(pendingLeave.startsAt))
                    : "Ngày nghỉ",
                  slots:
                    pendingLeave.startsAt && pendingLeave.endsAt
                      ? [
                          `${vietnamTime(pendingLeave.startsAt)} — ${vietnamTime(pendingLeave.endsAt)}`,
                        ]
                      : [],
                  status: "PENDING",
                }
              : null,
          );
          if (coach.employmentType === "PART_TIME") {
            const targetWeekRanges = targetWeek
              ? ranges.filter((range) => {
                  const date = vietnamIsoDate(range.startsAt);
                  return (
                    date >= targetWeek.weekStart && date <= targetWeek.weekEnd
                  );
                })
              : [];
            setPtAvailabilityRanges(
              targetWeekRanges.filter((range) => range.type === "AVAILABLE"),
            );
            setPtPartTimeSchedule(
              availabilityScheduleFromApi(targetWeekRanges),
            );
          } else {
            setPtAvailabilityRanges([]);
            setPtPartTimeSchedule({});
          }
          const activeClasses = classes.filter((item) =>
            ["DRAFT", "PUBLISHED", "IN_PROGRESS"].includes(item.status),
          );
          setPtAssignedBookings(
            activeClasses
              .flatMap(coachClassBookingsFromApi)
              .filter(
                (booking) =>
                  !["CANCELLED", "COMPLETED"].includes(booking.rawStatus),
              ),
          );
          setPtBackendHistory(
            classes
              .filter((item) => item.status === "CLOSED")
              .map((item) => {
                const bookings = coachClassBookingsFromApi(item);
                return {
                  id: item.id,
                  date:
                    bookings[0]?.fullDate ??
                    vietnamDateParts(item.startsAt).date,
                  time: `${vietnamTime(item.startsAt)} — ${vietnamTime(item.endsAt)}`,
                  packageName:
                    item.planCode === "GROUP_1_TO_5"
                      ? "Gói nhóm 1:5"
                      : item.planCode === "SMALL_GROUP_1_TO_2"
                        ? "Gói nhóm nhỏ 1:2"
                        : "Gói cá nhân 1:1",
                  coach: "PT đang đăng nhập",
                  attended: item.bookings.filter(
                    (booking) => booking.status === "COMPLETED",
                  ).length,
                  noShow: item.bookings.filter(
                    (booking) => booking.status === "NO_SHOW",
                  ).length,
                  note: "Kết quả đã được chốt và lưu trên hệ thống.",
                  completedAt: "Đã chốt",
                  members: item.bookings.map((booking) => ({
                    id: booking.id,
                    name: booking.customerName,
                    status:
                      booking.status === "NO_SHOW"
                        ? ("NO_SHOW" as const)
                        : ("CHECKED_IN" as const),
                  })),
                };
              }),
          );
          setAssessments(assessmentQueue.map(finalAssessmentFromApi));
        },
      )
      .catch((error) => {
        const message =
          error instanceof Error ? error.message : "Vui lòng thử lại.";
        setApiSyncError(message);
        setNotifications([
          {
            id: `sync-error-${Date.now()}`,
            title: "Chưa tải được dữ liệu PT",
            body: message,
            time: "Vừa xong",
            unread: true,
          },
        ]);
      })
      .finally(() => setApiSyncing(false));
  }, [apiSession, role, syncNonce]);

  useEffect(() => {
    console.log("fontsLoaded:", fontsLoaded);
    console.log("fontError:", fontError);
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="small" color={colors.berry} />
      </View>
    );
  }

  if (fontError) {
    console.error("Inter font load error:", fontError);
  }

  const selectedDayMeta =
    bookingDays.find((day) => day.id === selectedDay) ??
    bookingDays[0] ??
    weekDays[0];

  const handleConfirmBooking = async () => {
    if (!selectedSlot || bookingActionPending) {
      return;
    }
    if (!apiSession) {
      Alert.alert(
        "Phiên đăng nhập đã hết hạn",
        "Vui lòng đăng nhập lại trước khi đăng ký lịch.",
      );
      return;
    }

    setBookingActionPending(true);
    let booking: ScheduleBooking;
    try {
      const [day, month, year] = selectedDayMeta.fullDate.split(".");
      const startsAt = selectedSlot.id.includes("T")
        ? selectedSlot.id
        : `${year}-${month}-${day}T${selectedSlot.time}:00+07:00`;
      const created = rescheduleTarget
        ? await backend.rescheduleBooking(
            rescheduleTarget.id,
            startsAt,
            apiSession,
          )
        : await backend.createBooking(startsAt, apiSession);
      booking = {
        ...bookingFromApi(created),
        customerName: customerProfile?.customer.fullName ?? "Khách hàng",
      };
    } catch (error) {
      setNotifications((current) => [
        {
          id: `booking-error-${Date.now()}`,
          title: "Chưa thể đăng ký lịch",
          body:
            error instanceof Error ? error.message : "Vui lòng thử lại sau.",
          time: "Vừa xong",
          unread: true,
        },
        ...current,
      ]);
      setBookingActionPending(false);
      return;
    }
    setUpcoming((current) =>
      rescheduleTarget
        ? current.map((item) =>
            item.id === rescheduleTarget.id ? booking : item,
          )
        : [booking, ...current],
    );
    setSlots((current) =>
      current.map((slot) => {
        if (
          rescheduleTarget &&
          slot.id === rescheduleTarget.slotId &&
          slot.id !== selectedSlot.id
        ) {
          const available = Math.min(slot.available + 1, slot.total);
          return {
            ...slot,
            available,
            status:
              available <= 0 ? "full" : available <= 3 ? "busy" : "available",
          };
        }
        if (
          slot.id === selectedSlot.id &&
          slot.id !== rescheduleTarget?.slotId
        ) {
          const available = Math.max(slot.available - 1, 0);
          return {
            ...slot,
            available,
            status:
              available <= 0 ? "full" : available <= 3 ? "busy" : "available",
          };
        }
        return slot;
      }),
    );
    setNotifications((current) => [
      {
        id: `${rescheduleTarget ? "rescheduled" : "registered"}-${booking.id}`,
        title: rescheduleTarget
          ? "Đổi lịch thành công"
          : "Đăng ký lịch thành công",
        body: `${booking.day}, ${booking.fullDate} · ${booking.time}. Phòng gym đang sắp xếp PT.`,
        time: "Vừa xong",
        unread: true,
      },
      ...current,
    ]);
    setBookingActionPending(false);
    setModalMode("success");
  };

  const handleWeekChange = async (nextWeek: string) => {
    setWeek(nextWeek);
    setSelectedSlot(null);
    if (!apiSession || role !== "customer") return;
    try {
      const schedule = await backend.schedule(
        nextWeek === "Tuần sau" ? "next" : "current",
        apiSession,
      );
      const days = daysFromWeekStart(schedule.weekStart);
      setSlots(
        schedule.slots.map((slot) => slotFromApi(slot, schedule.planCode)),
      );
      setBookingDays(days);
      setSelectedDay(days[0].id);
    } catch (error) {
      Alert.alert(
        "Chưa tải được lịch tuần",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    }
  };

  const handleDayChange = (day: string) => {
    setSelectedDay(day);
    setSelectedSlot(null);
  };

  const handleCancelRequest = (booking: ScheduleBooking) => {
    setSelectedBooking(booking);
    setModalMode("cancel");
  };

  const handleConfirmCancel = async () => {
    if (selectedBooking && !bookingActionPending) {
      if (!apiSession) {
        Alert.alert(
          "Phiên đăng nhập đã hết hạn",
          "Vui lòng đăng nhập lại trước khi hủy lịch.",
        );
        return;
      }
      setBookingActionPending(true);
      try {
        await backend.cancelBooking(selectedBooking.id, apiSession);
      } catch (error) {
        setNotifications((current) => [
          {
            id: `cancel-error-${Date.now()}`,
            title: "Chưa thể hủy lịch",
            body:
              error instanceof Error ? error.message : "Vui lòng thử lại sau.",
            time: "Vừa xong",
            unread: true,
          },
          ...current,
        ]);
        setBookingActionPending(false);
        return;
      }
      const wasAssigned = selectedBooking.rawStatus === "ASSIGNED";
      setUpcoming((current) =>
        current.filter((booking) => booking.id !== selectedBooking.id),
      );
      const slotId =
        selectedBooking.slotId ??
        `slot-${Number(selectedBooking.time.slice(0, 2))}`;
      if (slotId) {
        setSlots((current) =>
          current.map((slot) =>
            slot.id === slotId
              ? {
                  ...slot,
                  available: Math.min(slot.available + 1, slot.total),
                  status: slot.available + 1 <= 2 ? "busy" : "available",
                }
              : slot,
          ),
        );
      }
      setCancelledBookings((current) => [
        {
          id: `cancelled-${selectedBooking.id}`,
          date: selectedBooking.fullDate.slice(0, 5),
          time: selectedBooking.time.slice(0, 5),
          result: "Đã hủy",
          note: wasAssigned
            ? "Khách đã hủy · sĩ số lớp và ca PT đã được cập nhật"
            : "Lịch đã được hủy bởi khách hàng",
        },
        ...current,
      ]);
      setNotifications((current) => [
        {
          id: `cancelled-${selectedBooking.id}`,
          title: "Đã hủy lịch tập",
          body: `${selectedBooking.day}, ${selectedBooking.fullDate} · ${selectedBooking.time}.${wasAssigned ? " Chỗ trong lớp đã được mở lại và PT đã được cập nhật." : " Chỗ đã được mở lại cho khách khác."}`,
          time: "Vừa xong",
          unread: true,
        },
        ...current,
      ]);
      setBookingActionPending(false);
    }
    setSelectedBooking(null);
    setModalMode(null);
  };
  const handleLogout = async () => {
    const currentSession = apiSession;

    try {
      if (currentSession) {
        const push = await getPushDeviceToken();

        if (push) {
          await deregisterDevice(push.token, currentSession);
        }

        await backend.logout(currentSession.refreshToken, currentSession);
      }
    } catch {
      // vẫn clear local session
    } finally {
      await saveSession(null);
      setApiSession(null);
      setApiSyncError(null);
      setCustomerProfile(null);
      setRole(null);
      setPendingRole(null);
      setModalMode(null);
    }
  };

  const handleLogoutAll = () => {
    Alert.alert(
      "Đăng xuất mọi thiết bị",
      "Tất cả phiên đăng nhập của tài khoản này sẽ bị thu hồi. Bạn sẽ cần nhập OTP lại.",
      [
        { text: "Giữ phiên", style: "cancel" },
        {
          text: "Đăng xuất tất cả",
          style: "destructive",
          onPress: () => {
            const currentSession = apiSession;
            void (async () => {
              try {
                if (currentSession) await backend.logoutAll(currentSession);
              } catch (error) {
                Alert.alert(
                  "Chưa thể đăng xuất",
                  error instanceof Error ? error.message : "Vui lòng thử lại.",
                );
                return;
              }
              await saveSession(null);
              setApiSession(null);
              setApiSyncError(null);
              setCustomerProfile(null);
              setRole(null);
              setPendingRole(null);
              setModalMode(null);
            })();
          },
        },
      ],
    );
  };

  const handleRoleSelection = async (nextRole: "customer" | "pt") => {
    if (!apiSession) {
      setPendingRole(nextRole);
      return;
    }

    setCheckingSavedRole(true);
    try {
      const identity = await backend.me(apiSession);
      const expectedRole = backendRoleFor(nextRole);
      if (!identity.roles.includes(expectedRole)) {
        Alert.alert(
          "Vai trò không khớp",
          `Số điện thoại này không có quyền ${nextRole === "customer" ? "Khách hàng" : "PT"}. Quyền hiện có: ${identity.roles.join(", ") || "chưa được cấp"}.`,
        );
        return;
      }
      setApiSyncError(null);
      setRole(nextRole);
      setActiveTab(nextRole === "customer" ? "home" : "ptSchedule");
    } catch {
      await saveSession(null);
      setApiSession(null);
      setPendingRole(nextRole);
    } finally {
      setCheckingSavedRole(false);
    }
  };

  const handleOpenDetail = (booking: ScheduleBooking) => {
    setSelectedBooking(booking);
    setModalMode("detail");
  };

  const handleOpenBooking = () => {
    if (!backendPackage || backendPackage.status !== "ACTIVE") {
      Alert.alert(
        "Chưa thể đặt lịch",
        "Bạn cần có gói đang hoạt động. Vui lòng liên hệ quầy để được hỗ trợ.",
      );
      return;
    }

    if (completedCount + upcoming.length >= totalSessions) {
      Alert.alert(
        "Đã dùng hết quyền đặt lịch",
        "Các buổi còn lại đã hoàn thành hoặc đã được giữ chỗ.",
      );
      return;
    }

    setActiveTab("book");
  };

  const handleStartReschedule = async (booking: ScheduleBooking) => {
    if (!apiSession) {
      Alert.alert(
        "Phiên đăng nhập đã hết hạn",
        "Vui lòng đăng nhập lại trước khi đổi lịch.",
      );
      return;
    }
    try {
      const currentSchedule = await backend.schedule("current", apiSession);
      const bookingInstant = booking.slotId
        ? new Date(booking.slotId).getTime()
        : Number.NaN;
      const belongsToCurrent = currentSchedule.slots.some(
        (slot) =>
          Number.isFinite(bookingInstant) &&
          new Date(slot.startsAt).getTime() === bookingInstant,
      );
      const targetSchedule = belongsToCurrent
        ? currentSchedule
        : await backend.schedule("next", apiSession);
      const days = daysFromWeekStart(targetSchedule.weekStart);
      const day = days.find((item) => item.fullDate === booking.fullDate);
      setSlots(
        targetSchedule.slots.map((slot) =>
          slotFromApi(slot, targetSchedule.planCode),
        ),
      );
      setBookingDays(days);
      setRescheduleTarget(booking);
      setSelectedBooking(null);
      setSelectedSlot(null);
      setSelectedDay(day?.id ?? days[0].id);
      setWeek(targetSchedule.week === "NEXT" ? "Tuần sau" : "Tuần này");
      setModalMode(null);
      setActiveTab("book");
    } catch (error) {
      Alert.alert(
        "Chưa thể mở lịch đổi",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    }
  };

  const closeSuccess = () => {
    setModalMode(null);
    setSelectedSlot(null);
    setRescheduleTarget(null);
    setActiveTab("calendar");
    setScheduleMode("Sắp tới");
  };

  const handleNotificationPress = async (item: NotificationItem) => {
    if (item.unread && isBackendId(item.id)) {
      if (!apiSession) {
        Alert.alert(
          "Phiên đăng nhập đã hết hạn",
          "Vui lòng đăng nhập lại để cập nhật thông báo.",
        );
        return;
      }
      try {
        await backend.markNotificationRead(item.id, apiSession);
      } catch (error) {
        Alert.alert(
          "Chưa thể cập nhật thông báo",
          error instanceof Error ? error.message : "Vui lòng thử lại.",
        );
        return;
      }
    }
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === item.id
          ? { ...notification, unread: false }
          : notification,
      ),
    );
    setModalMode(null);
    if (role === "pt") {
      setActiveTab(
        item.title.includes("Kết quả") || item.title.includes("đánh giá")
          ? "ptAssessment"
          : "ptClasses",
      );
      return;
    }
    if (item.title.includes("Kết quả")) {
      setActiveTab("progress");
      return;
    }
    setActiveTab("calendar");
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!apiSession) {
      Alert.alert(
        "Phiên đăng nhập đã hết hạn",
        "Vui lòng đăng nhập lại để cập nhật thông báo.",
      );
      return;
    }
    try {
      await backend.markAllNotificationsRead(apiSession);
      setNotifications((current) =>
        current.map((item) => ({ ...item, unread: false })),
      );
      setModalMode(null);
    } catch (error) {
      Alert.alert(
        "Chưa thể cập nhật thông báo",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    }
  };

  const handlePtAttendance = async (
    bookingId: string,
    status: "CHECKED_IN" | "NO_SHOW",
  ) => {
    const booking = ptAssignedBookings.find((item) => item.id === bookingId);
    if (!apiSession || !booking?.classSessionId) {
      Alert.alert("Chưa thể điểm danh", "Lớp chưa có dữ liệu Backend hợp lệ.");
      return;
    }
    try {
      await backend.recordAttendance(
        booking.classSessionId,
        bookingId,
        status,
        apiSession,
      );
    } catch (error) {
      Alert.alert(
        "Chưa thể điểm danh",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
      return;
    }
    setPtAssignedBookings((current) =>
      current.map((item) =>
        item.id === bookingId ? { ...item, rawStatus: status } : item,
      ),
    );
  };

  const handlePtFinishClass = async (bookingIds: string[], note: string) => {
    const classBookings = ptAssignedBookings.filter((booking) =>
      bookingIds.includes(booking.id),
    );
    const checkedIn = classBookings.filter(
      (booking) => booking.rawStatus === "CHECKED_IN",
    );
    const noShows = classBookings.filter(
      (booking) => booking.rawStatus === "NO_SHOW",
    );
    const firstBooking = classBookings[0];
    if (!apiSession || !firstBooking?.classSessionId) {
      Alert.alert("Chưa thể chốt lớp", "Lớp chưa có dữ liệu Backend hợp lệ.");
      return;
    }
    try {
      await backend.closeClass(firstBooking.classSessionId, apiSession);
    } catch (error) {
      Alert.alert(
        "Chưa thể chốt lớp",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
      return;
    }
    setPtAssignedBookings((current) =>
      current.filter(
        (booking) => booking.classSessionId !== firstBooking.classSessionId,
      ),
    );
    setPtBackendHistory((current) => [
      {
        id: firstBooking.classSessionId!,
        date: firstBooking.fullDate,
        time: firstBooking.time,
        packageName:
          firstBooking.packageType === "GROUP_1_5"
            ? "Gói nhóm 1:5"
            : firstBooking.packageType === "SEMI_PRIVATE_1_2"
              ? "Gói nhóm nhỏ 1:2"
              : "Gói cá nhân 1:1",
        coach: "PT đang đăng nhập",
        attended: checkedIn.length,
        noShow: noShows.length,
        note,
        completedAt: "Vừa xong",
        members: classBookings.map((booking) => ({
          id: booking.id,
          name: booking.customerName,
          status:
            booking.rawStatus === "NO_SHOW"
              ? ("NO_SHOW" as const)
              : ("CHECKED_IN" as const),
        })),
      },
      ...current,
    ]);
    Alert.alert(
      "Đã chốt lớp",
      `${checkedIn.length} khách hoàn thành${noShows.length ? ` · ${noShows.length} khách vắng` : ""}.`,
    );
  };

  const renderScreen = () => {
    if (!role) {
      if (pendingRole) {
        return (
          <OtpLoginScreen
            role={pendingRole}
            onBack={() => setPendingRole(null)}
            onSuccess={(session) => {
              const selectedRole = pendingRole;
              void (async () => {
                try {
                  const identity = await backend.me(session);
                  const expectedRole = backendRoleFor(selectedRole);
                  if (!identity.roles.includes(expectedRole)) {
                    Alert.alert(
                      "Vai trò không khớp",
                      `Số điện thoại này không có quyền ${selectedRole === "customer" ? "Khách hàng" : "PT"}. Quyền hiện có: ${identity.roles.join(", ") || "chưa được cấp"}.`,
                    );
                    return;
                  }
                  await saveSession(session);

                  try {
                    const push = await getPushDeviceToken();

                    if (push) {
                      await registerDevice(push.token, push.platform, session);

                      console.log("FCM device registered:", push.token);
                    }
                  } catch (error) {
                    console.warn("Push registration failed:", error);
                  }

                  setApiSyncing(true);
                  setApiSession(session);
                  setRole(selectedRole);
                  setActiveTab(
                    selectedRole === "customer" ? "home" : "ptSchedule",
                  );
                  setPendingRole(null);
                } catch (error) {
                  Alert.alert(
                    "Chưa thể xác thực vai trò",
                    error instanceof Error
                      ? error.message
                      : "Vui lòng thử lại.",
                  );
                }
              })();
            }}
          />
        );
      }
      if (checkingSavedRole) {
        return (
          <View style={styles.apiLoading}>
            <ActivityIndicator size="small" color={colors.berry} />
            <Text style={styles.apiLoadingTitle}>
              Đang kiểm tra phiên đăng nhập
            </Text>
            <Text style={styles.apiLoadingText}>
              Women Gym đang xác nhận vai trò đã được cấp cho tài khoản.
            </Text>
          </View>
        );
      }
      return (
        <RoleSelectScreen
          onSelect={(nextRole) => void handleRoleSelection(nextRole)}
        />
      );
    }

    if (apiSession && apiSyncing) {
      return (
        <View style={styles.apiLoading}>
          <ActivityIndicator size="small" color={colors.berry} />
          <Text style={styles.apiLoadingTitle}>Đang đồng bộ dữ liệu</Text>
          <Text style={styles.apiLoadingText}>
            Đang tải hồ sơ, gói tập và lịch mới nhất từ Backend.
          </Text>
        </View>
      );
    }

    if (apiSession && apiSyncError) {
      return (
        <View style={styles.apiLoading}>
          <Text style={styles.apiLoadingTitle}>Chưa đồng bộ được dữ liệu</Text>
          <Text style={styles.apiLoadingText}>{apiSyncError}</Text>
          <PressScale
            onPress={() => setSyncNonce((value) => value + 1)}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Thử lại</Text>
          </PressScale>
        </View>
      );
    }

    if (role === "pt") {
      if (activeTab === "ptClasses") {
        return (
          <PtClassesScreen
            assignedBookings={ptAssignedBookings}
            classHistory={ptBackendHistory}
            onBookingCheckIn={(bookingId) =>
              handlePtAttendance(bookingId, "CHECKED_IN")
            }
            onBookingNoShow={(bookingId) =>
              handlePtAttendance(bookingId, "NO_SHOW")
            }
            onFinishClass={handlePtFinishClass}
          />
        );
      }

      if (activeTab === "ptAssessment") {
        return (
          <PtAssessmentScreen
            assessments={assessments}
            onSave={async (id, result) => {
              const assessment = assessments.find((item) => item.id === id);
              if (!apiSession || !assessment) {
                Alert.alert(
                  "Chưa thể lưu đánh giá",
                  "Phiếu đánh giá hoặc phiên Backend không còn hợp lệ.",
                );
                return false;
              }
              try {
                await backend.submitFinalAssessment(
                  id,
                  {
                    heightCm: assessment.initial.height,
                    weightKg: result.weight,
                    bodyFatPercentage: result.bodyFat,
                    muscleMassKg: result.muscle,
                    bustCm: result.chest,
                    waistCm: result.waist,
                    hipCm: result.hip,
                    comment: "PT đã đo và ghi nhận kết quả cuối gói.",
                  },
                  apiSession,
                );
              } catch (error) {
                Alert.alert(
                  "Chưa thể lưu đánh giá",
                  error instanceof Error ? error.message : "Vui lòng thử lại.",
                );
                return false;
              }
              setAssessments((current) =>
                current.map((item) =>
                  item.id === id
                    ? {
                        ...item,
                        status: "SUBMITTED",
                        final: result,
                        completedAt: "Vừa xong",
                      }
                    : item,
                ),
              );
              setNotifications((current) => [
                {
                  id: `assessment-${id}`,
                  title: "Đã gửi kết quả cuối gói",
                  body: "Số đo đã được gửi và đang chờ Admin duyệt.",
                  time: "Vừa xong",
                  unread: true,
                },
                ...current,
              ]);
              return true;
            }}
          />
        );
      }

      if (activeTab === "ptAccount") {
        return (
          <PtAccountScreen
            profile={ptProfile}
            employmentType={ptEmploymentType}
            employmentRequest={ptEmploymentRequest}
            onRequestEmploymentChange={(target) => {
              if (!apiSession) {
                Alert.alert(
                  "Phiên đăng nhập đã hết hạn",
                  "Vui lòng đăng nhập lại trước khi gửi yêu cầu.",
                );
                return;
              }
              void backend
                .createCoachChangeRequest(
                  {
                    type: "EMPLOYMENT_TYPE",
                    targetEmploymentType: target,
                    reason: `PT đề nghị chuyển sang ${target}`,
                  },
                  apiSession,
                )
                .then(() => {
                  setPtEmploymentRequest({ target, status: "PENDING" });
                  setNotifications((current) => [
                    {
                      id: `employment-request-${Date.now()}`,
                      title: "Đã gửi yêu cầu đổi loại PT",
                      body: "Admin sẽ xem xét và phản hồi trên hệ thống.",
                      time: "Vừa xong",
                      unread: true,
                    },
                    ...current,
                  ]);
                })
                .catch((error) =>
                  Alert.alert(
                    "Chưa thể gửi yêu cầu",
                    error instanceof Error
                      ? error.message
                      : "Vui lòng thử lại.",
                  ),
                );
            }}
            onSwitchRole={() => void handleLogout()}
            onLogoutAll={handleLogoutAll}
          />
        );
      }

      return (
        <PtScheduleScreen
          employmentType={ptEmploymentType}
          approvedPartTimeSlots={ptPartTimeSchedule}
          pendingEmploymentType={ptEmploymentRequest?.target}
          pendingScheduleRequest={ptScheduleRequest}
          days={ptScheduleDays}
          onSubmitScheduleRequest={async (request) => {
            if (!apiSession) {
              Alert.alert(
                "Phiên đăng nhập đã hết hạn",
                "Vui lòng đăng nhập lại trước khi gửi lịch làm việc.",
              );
              return false;
            }
            if (request.type === "SHIFT_CHANGE") {
              const day = ptScheduleDays.find(
                (item) => item.fullLabel === request.day,
              );
              if (!day) {
                Alert.alert(
                  "Ngày không hợp lệ",
                  "Không xác định được ngày xin nghỉ.",
                );
                return false;
              }
              try {
                const saved = await backend.createCoachChangeRequest(
                  {
                    type: "LEAVE",
                    startsAt: availabilityInstant(day.fullDate, "05:00"),
                    endsAt: availabilityInstant(day.fullDate, "22:00"),
                    reason: `PT xin nghỉ hoặc đổi ca ngày ${day.fullDate}`,
                  },
                  apiSession,
                );
                setPtScheduleRequest({ ...request, id: saved.id });
                return true;
              } catch (error) {
                Alert.alert(
                  "Chưa thể gửi yêu cầu",
                  error instanceof Error ? error.message : "Vui lòng thử lại.",
                );
                return false;
              }
            }
            const day = ptScheduleDays.find(
              (item) => item.fullLabel === request.day,
            );
            if (!day) {
              Alert.alert(
                "Ngày không hợp lệ",
                "Không xác định được ngày đăng ký.",
              );
              return false;
            }
            try {
              const approvedSlots = ptPartTimeSchedule[request.day] ?? [];
              const newSlots = request.slots.filter(
                (slot) => !approvedSlots.includes(slot),
              );
              const removedSlots = approvedSlots.filter(
                (slot) => !request.slots.includes(slot),
              );
              if (!newSlots.length && !removedSlots.length) {
                Alert.alert(
                  "Lịch đã được lưu",
                  "Các ca đã chọn đều có trên hệ thống, không tạo thêm bản ghi trùng.",
                );
                return true;
              }
              const dayIsoDate = day.fullDate.split(".").reverse().join("-");
              const rangesToDelete = ptAvailabilityRanges.filter(
                (range) =>
                  range.type === "AVAILABLE" &&
                  vietnamIsoDate(range.startsAt) === dayIsoDate &&
                  removedSlots.includes(
                    `${vietnamTime(range.startsAt)} — ${vietnamTime(range.endsAt)}`,
                  ),
              );
              for (const range of rangesToDelete) {
                await backend.deleteCoachAvailability(range.id, apiSession);
              }
              const createdRanges: BackendCoachTimeRange[] = [];
              for (const slot of newSlots) {
                const [startTime, endTime] = slot.split(/\s+[—–-]\s+/);
                createdRanges.push(
                  await backend.createCoachAvailability(
                    availabilityInstant(day.fullDate, startTime),
                    availabilityInstant(day.fullDate, endTime),
                    apiSession,
                  ),
                );
              }
              const deletedIds = new Set(
                rangesToDelete.map((range) => range.id),
              );
              setPtAvailabilityRanges((current) => [
                ...current.filter((range) => !deletedIds.has(range.id)),
                ...createdRanges,
              ]);
              setPtPartTimeSchedule((current) => ({
                ...current,
                [request.day]: [...request.slots].sort(),
              }));
              const summary = [
                newSlots.length ? `thêm ${newSlots.length}` : "",
                removedSlots.length ? `hủy ${removedSlots.length}` : "",
              ]
                .filter(Boolean)
                .join(", ");
              setNotifications((current) => [
                {
                  id: `availability-saved-${Date.now()}`,
                  title: "Đã lưu lịch làm việc",
                  body: `Đã ${summary} ca và đồng bộ với Backend.`,
                  time: "Vừa xong",
                  unread: true,
                },
                ...current,
              ]);
              return true;
            } catch (error) {
              setSyncNonce((value) => value + 1);
              Alert.alert(
                "Chưa thể lưu lịch",
                error instanceof Error ? error.message : "Vui lòng thử lại.",
              );
              return false;
            }
          }}
        />
      );
    }

    if (activeTab === "book") {
      return (
        <BookingScreen
          week={week}
          onWeekChange={handleWeekChange}
          selectedDay={selectedDay}
          onDayChange={handleDayChange}
          selectedSlot={selectedSlot}
          onSlotChange={setSelectedSlot}
          onContinue={() => setModalMode("confirm")}
          availableToBook={
            rescheduleTarget
              ? 1
              : Math.max(totalSessions - completedCount - upcoming.length, 0)
          }
          slots={slots}
          capacity={backendPackage?.capacity}
          intent={rescheduleTarget ? "reschedule" : "book"}
          currentSlotId={rescheduleTarget?.slotId}
          days={bookingDays}
        />
      );
    }

    if (activeTab === "calendar") {
      return (
        <ScheduleScreen
          mode={scheduleMode}
          onModeChange={setScheduleMode}
          onCancel={handleCancelRequest}
          onOpenDetail={handleOpenDetail}
          onBook={handleOpenBooking}
          upcoming={upcoming}
          history={history}
          cancelled={cancelledBookings}
          noShows={noShowBookings}
          completedCount={completedCount}
          totalSessions={totalSessions}
        />
      );
    }

    if (activeTab === "progress") {
      return (
        <ProgressScreen
          completedCount={completedCount}
          totalSessions={totalSessions}
          measurements={measurements}
          finalAssessment={currentAssessment}
          assessmentHistory={assessmentHistory}
          currentMetrics={
            usingCustomerBackend && backendPackage?.initialMeasurement
              ? {
                  weight: Number(
                    backendPackage.initialMeasurement.weightKg ?? 0,
                  ),
                  height: Number(
                    backendPackage.initialMeasurement.heightCm ?? 0,
                  ),
                  bodyFat: Number(
                    backendPackage.initialMeasurement.bodyFatPercentage ?? 0,
                  ),
                  muscle: Number(
                    backendPackage.initialMeasurement.muscleMassKg ?? 0,
                  ),
                  chest: Number(backendPackage.initialMeasurement.bustCm ?? 0),
                  waist: Number(backendPackage.initialMeasurement.waistCm ?? 0),
                  hip: Number(backendPackage.initialMeasurement.hipCm ?? 0),
                }
              : undefined
          }
          onOpenFinalResult={(assessmentId) => {
            setSelectedAssessment(
              assessmentHistory.find((item) => item.id === assessmentId) ??
                currentAssessment ??
                null,
            );
            setModalMode("finalResult");
          }}
          onOpenAssessment={() => setModalMode("assessment")}
        />
      );
    }

    if (activeTab === "account") {
      return (
        <CustomerAccountScreen
          packageStatus={packageStatus}
          profile={customerProfile}
          onSwitchRole={() => void handleLogout()}
          onLogoutAll={handleLogoutAll}
        />
      );
    }

    return (
      <HomeScreen
        onBook={handleOpenBooking}
        onOpenSchedule={() => setActiveTab("calendar")}
        onOpenNotifications={() => setModalMode("notifications")}
        completedCount={completedCount}
        reservedCount={upcoming.length}
        nextBooking={upcoming[0]}
        customerName={customerProfile?.customer.fullName}
        packageName={backendPackage?.planName}
        packageDescription={backendPackage?.goal?.note ?? undefined}
        packageCode={backendPackage?.planCode}
        totalSessions={totalSessions}
        weeklyActivity={bookingDays.map((day) => ({
          label: day.label,
          status: history.some((item) => item.date === day.fullDate)
            ? ("complete" as const)
            : upcoming.some((item) => item.fullDate === day.fullDate)
              ? ("next" as const)
              : ("none" as const),
        }))}
      />
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.appFrame}>
        <View style={styles.ambientOne} />
        <View style={styles.ambientTwo} />
        <View style={styles.content}>{renderScreen()}</View>

        {role ? (
          <View style={styles.tabBar}>
            {(role === "customer" ? customerTabs : ptTabs).map((tab) => {
              const active = tab.activeKeys
                ? tab.activeKeys.includes(activeTab)
                : activeTab === tab.key;
              return (
                <PressScale
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  containerStyle={styles.tabItemContainer}
                  style={styles.tabItem}
                >
                  <View
                    style={[styles.glyphWrap, active && styles.glyphWrapActive]}
                  >
                    <NavGlyph type={tab.glyph} active={active} />
                  </View>
                  <Text
                    style={[styles.tabLabel, active && styles.tabLabelActive]}
                  >
                    {tab.label}
                  </Text>
                  {active ? <View style={styles.activeIndicator} /> : null}
                </PressScale>
              );
            })}
          </View>
        ) : null}
      </View>

      <Modal
        animationType="fade"
        transparent
        visible={modalMode !== null}
        onRequestClose={() => setModalMode(null)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalScroll}
          >
            <View style={styles.modalSheet}>
              {modalMode === "notifications" ? (
                <>
                  <View style={styles.notificationsHeader}>
                    <View>
                      <Text style={styles.notificationsKicker}>THÔNG BÁO</Text>
                      <Text style={styles.notificationsTitle}>
                        Cập nhật mới
                      </Text>
                    </View>
                    <PressScale
                      onPress={() => setModalMode(null)}
                      style={styles.notificationsClose}
                    >
                      <Text style={styles.notificationsCloseText}>×</Text>
                    </PressScale>
                  </View>
                  <View style={styles.notificationsList}>
                    {notifications.map((item) => (
                      <PressScale
                        key={item.id}
                        onPress={() => void handleNotificationPress(item)}
                        style={[
                          styles.notificationItem,
                          item.unread && styles.notificationItemUnread,
                        ]}
                      >
                        <View style={styles.notificationItemTop}>
                          <Text style={styles.notificationItemTitle}>
                            {item.title}
                          </Text>
                          {item.unread ? (
                            <View style={styles.notificationUnreadDot} />
                          ) : null}
                        </View>
                        <Text style={styles.notificationItemBody}>
                          {item.body}
                        </Text>
                        <Text style={styles.notificationItemTime}>
                          {item.time}
                        </Text>
                      </PressScale>
                    ))}
                  </View>
                  <PressScale
                    onPress={() => void handleMarkAllNotificationsRead()}
                    containerStyle={styles.modalButtonContainer}
                    style={styles.modalSecondary}
                  >
                    <Text style={styles.modalSecondaryText}>
                      Đánh dấu đã đọc
                    </Text>
                  </PressScale>
                </>
              ) : null}
              {modalMode === "finalResult" && modalAssessment?.final ? (
                <>
                  <View style={[styles.modalMark, styles.successMark]}>
                    <Text style={styles.finalResultMark}>✓</Text>
                  </View>
                  <Text style={styles.modalTitle}>Kết quả cuối gói</Text>
                  <Text style={styles.modalBody}>
                    {modalAssessment.packageName} · PT đã lưu ngày{" "}
                    {modalAssessment.completedAt}. Bạn có thể xem lại kết quả
                    bất cứ lúc nào.
                  </Text>
                  <View style={styles.bookingSummary}>
                    {[
                      [
                        "Cân nặng",
                        `${modalAssessment.initial.weight} → ${modalAssessment.final.weight} kg`,
                      ],
                      [
                        "Phần trăm mỡ",
                        `${modalAssessment.initial.bodyFat} → ${modalAssessment.final.bodyFat}%`,
                      ],
                      [
                        "Khối lượng cơ",
                        `${modalAssessment.initial.muscle} → ${modalAssessment.final.muscle} kg`,
                      ],
                      [
                        "Vòng ngực",
                        `${modalAssessment.initial.chest} → ${modalAssessment.final.chest} cm`,
                      ],
                      [
                        "Vòng eo",
                        `${modalAssessment.initial.waist} → ${modalAssessment.final.waist} cm`,
                      ],
                      [
                        "Vòng mông",
                        `${modalAssessment.initial.hip} → ${modalAssessment.final.hip} cm`,
                      ],
                    ].map(([label, value], index) => (
                      <View key={label}>
                        <View style={styles.summaryRow}>
                          <Text style={styles.summaryLabel}>{label}</Text>
                          <Text style={styles.summaryValue}>{value}</Text>
                        </View>
                        {index < 5 ? (
                          <View style={styles.summaryDivider} />
                        ) : null}
                      </View>
                    ))}
                  </View>
                  <PressScale
                    onPress={() => setModalMode(null)}
                    containerStyle={styles.modalButtonContainer}
                    style={styles.modalPrimary}
                  >
                    <Text style={styles.modalPrimaryText}>Đã hiểu</Text>
                  </PressScale>
                </>
              ) : null}
              {modalMode === "confirm" && selectedSlot ? (
                <>
                  <View style={styles.modalMark}>
                    <View style={styles.modalCalendar}>
                      <View style={styles.modalCalendarTop} />
                      <Text style={styles.modalCalendarDate}>
                        {selectedDayMeta.date}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.modalTitle}>
                    {rescheduleTarget
                      ? "Xác nhận đổi lịch"
                      : "Xác nhận lịch tập"}
                  </Text>
                  <Text style={styles.modalBody}>
                    {rescheduleTarget
                      ? `Lịch ${rescheduleTarget.time} sẽ được chuyển sang khung giờ mới sau khi xác nhận.`
                      : "Một lượt trong gói sẽ được giữ cho lịch này."}
                  </Text>
                  <View style={styles.bookingSummary}>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Thời gian</Text>
                      <Text style={styles.summaryValue}>
                        {selectedSlot.time} — {selectedSlot.endTime}
                      </Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Ngày tập</Text>
                      <Text style={styles.summaryValue}>
                        {selectedDayMeta.fullLabel}, {selectedDayMeta.fullDate}
                      </Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Gói còn lại</Text>
                      <Text style={styles.summaryValue}>
                        {Math.max(totalSessions - completedCount, 0)} lượt đăng
                        ký
                      </Text>
                    </View>
                  </View>
                  <PressScale
                    disabled={bookingActionPending}
                    onPress={handleConfirmBooking}
                    containerStyle={styles.modalButtonContainer}
                    style={[
                      styles.modalPrimary,
                      bookingActionPending && styles.modalActionDisabled,
                    ]}
                  >
                    <Text style={styles.modalPrimaryText}>
                      {bookingActionPending
                        ? "Đang xử lý…"
                        : rescheduleTarget
                          ? "Xác nhận đổi lịch"
                          : "Xác nhận đăng ký"}
                    </Text>
                  </PressScale>
                  <PressScale
                    disabled={bookingActionPending}
                    onPress={() => setModalMode(null)}
                    containerStyle={styles.modalButtonContainer}
                    style={styles.modalSecondary}
                  >
                    <Text style={styles.modalSecondaryText}>Chọn giờ khác</Text>
                  </PressScale>
                </>
              ) : null}

              {modalMode === "success" ? (
                <>
                  <View style={[styles.modalMark, styles.successMark]}>
                    <View style={styles.successCheck} />
                  </View>
                  <Text style={styles.modalTitle}>
                    {rescheduleTarget ? "Đã đổi lịch" : "Đăng ký thành công"}
                  </Text>
                  <Text style={styles.modalBody}>
                    {rescheduleTarget
                      ? "Lịch cũ đã được thay thế và khung giờ mới đã được cập nhật trên hệ thống."
                      : "Lịch của bạn đã được giữ. Chúng tôi sẽ thông báo khi lớp được phân."}
                  </Text>
                  <PressScale
                    onPress={closeSuccess}
                    containerStyle={styles.modalButtonContainer}
                    style={styles.modalPrimary}
                  >
                    <Text style={styles.modalPrimaryText}>
                      Xem lịch của tôi
                    </Text>
                  </PressScale>
                </>
              ) : null}

              {modalMode === "cancel" ? (
                <>
                  <View style={[styles.modalMark, styles.cancelMark]}>
                    <View style={styles.cancelLineOne} />
                    <View style={styles.cancelLineTwo} />
                  </View>
                  <Text style={styles.modalTitle}>Hủy lịch tập này?</Text>
                  <Text style={styles.modalBody}>
                    {selectedBooking
                      ? `${selectedBooking.day}, ${selectedBooking.fullDate} · ${selectedBooking.time}`
                      : "Lượt giữ chỗ sẽ được hoàn lại ngay sau khi lịch được hủy."}
                  </Text>
                  <PressScale
                    disabled={bookingActionPending}
                    onPress={handleConfirmCancel}
                    containerStyle={styles.modalButtonContainer}
                    style={[
                      styles.cancelPrimary,
                      bookingActionPending && styles.modalActionDisabled,
                    ]}
                  >
                    <Text style={styles.modalPrimaryText}>
                      {bookingActionPending ? "Đang hủy…" : "Xác nhận hủy"}
                    </Text>
                  </PressScale>
                  <PressScale
                    disabled={bookingActionPending}
                    onPress={() => setModalMode(null)}
                    containerStyle={styles.modalButtonContainer}
                    style={styles.modalSecondary}
                  >
                    <Text style={styles.modalSecondaryText}>Giữ lịch tập</Text>
                  </PressScale>
                </>
              ) : null}

              {modalMode === "detail" && selectedBooking ? (
                <>
                  <View style={styles.modalMark}>
                    <View style={styles.modalCalendar}>
                      <View style={styles.modalCalendarTop} />
                      <Text style={styles.modalCalendarDate}>
                        {selectedBooking.date}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.modalTitle}>Chi tiết buổi tập</Text>
                  <Text style={styles.modalBody}>
                    {selectedBooking.day}, {selectedBooking.fullDate} ·{" "}
                    {selectedBooking.time}
                  </Text>
                  <View style={styles.bookingSummary}>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Trạng thái</Text>
                      <Text style={styles.summaryValue}>
                        {selectedBooking.status}
                      </Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Điều phối</Text>
                      <Text style={styles.summaryValue}>
                        {selectedBooking.room}
                      </Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>
                        PT hướng dẫn buổi này
                      </Text>
                      <Text style={styles.summaryValue}>
                        {selectedBooking.coach}
                      </Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Check-in</Text>
                      <Text style={styles.summaryValue}>
                        {selectedBooking.checkInWindow}
                      </Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Gói tập</Text>
                      <Text style={styles.summaryValue}>
                        {selectedBooking.packageImpact}
                      </Text>
                    </View>
                  </View>
                  {["REGISTERED", "ASSIGNED"].includes(
                    selectedBooking.rawStatus,
                  ) ? (
                    <PressScale
                      onPress={() =>
                        void handleStartReschedule(selectedBooking)
                      }
                      containerStyle={styles.modalButtonContainer}
                      style={styles.modalSecondary}
                    >
                      <Text style={styles.modalSecondaryText}>
                        Đổi sang khung giờ khác
                      </Text>
                    </PressScale>
                  ) : null}
                  <PressScale
                    onPress={() => setModalMode(null)}
                    containerStyle={styles.modalButtonContainer}
                    style={styles.modalPrimary}
                  >
                    <Text style={styles.modalPrimaryText}>Đã hiểu</Text>
                  </PressScale>
                </>
              ) : null}

              {modalMode === "assessment" ? (
                <>
                  <View style={styles.modalMark}>
                    <Text style={styles.assessmentMarkText}>
                      {totalSessions || "—"}
                    </Text>
                  </View>
                  <Text style={styles.modalTitle}>Đánh giá cuối gói</Text>
                  <Text style={styles.modalBody}>
                    {totalSessions > 0 && completedCount >= totalSessions
                      ? `Bạn đã đủ ${totalSessions} buổi. PT có thể ghi nhận đánh giá cuối gói.`
                      : `Cần hoàn thành thêm ${Math.max(totalSessions - completedCount, 0)} buổi để mở đánh giá chính thức.`}
                  </Text>
                  <View style={styles.bookingSummary}>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Tiến độ</Text>
                      <Text style={styles.summaryValue}>
                        {completedCount}/{totalSessions || "—"} buổi hoàn thành
                      </Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Trạng thái</Text>
                      <Text style={styles.summaryValue}>
                        {currentAssessment?.status === "COMPLETED"
                          ? "Đã có kết quả cuối gói"
                          : totalSessions > 0 && completedCount >= totalSessions
                            ? "Chờ PT nhập số đo cuối"
                            : "Chưa đủ điều kiện"}
                      </Text>
                    </View>
                  </View>
                  <PressScale
                    onPress={() => setModalMode(null)}
                    containerStyle={styles.modalButtonContainer}
                    style={styles.modalPrimary}
                  >
                    <Text style={styles.modalPrimaryText}>Đã hiểu</Text>
                  </PressScale>
                </>
              ) : null}
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
  apiLoading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 42,
    backgroundColor: colors.canvas,
  },
  apiLoadingTitle: {
    marginTop: 16,
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 18,
  },
  apiLoadingText: {
    marginTop: 7,
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  retryButton: {
    minWidth: 150,
    height: 48,
    marginTop: 20,
    paddingHorizontal: 24,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.berry,
  },
  retryButtonText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
    paddingTop: Platform.OS === "android" ? NativeStatusBar.currentHeight : 0,
  },
  appFrame: {
    flex: 1,
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    overflow: "hidden",
  },
  content: {
    flex: 1,
  },
  ambientOne: {
    position: "absolute",
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: colors.berrySoft,
    opacity: 0.18,
    top: -126,
    right: -104,
  },
  ambientTwo: {
    position: "absolute",
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: colors.coralSoft,
    opacity: 0.14,
    bottom: 40,
    left: -150,
  },
  tabBar: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: Platform.OS === "ios" ? 8 : 10,
    height: 78,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 5,
    ...shadow,
  },
  tabItem: {
    width: "100%",
    height: 68,
    alignItems: "center",
    justifyContent: "center",
  },
  tabItemContainer: {
    width: "25%",
  },
  glyphWrap: {
    width: 36,
    height: 31,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  glyphWrapActive: {
    backgroundColor: colors.berrySoft,
  },
  tabLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
    marginTop: 3,
  },
  tabLabelActive: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
  },
  activeIndicator: {
    position: "absolute",
    bottom: -1,
    width: 18,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.berry,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(24,14,18,0.58)",
    justifyContent: "flex-end",
    padding: 12,
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: "flex-end",
  },
  modalSheet: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    borderRadius: 30,
    backgroundColor: colors.surface,
    padding: 24,
    paddingBottom: Platform.OS === "ios" ? 32 : 24,
    alignItems: "center",
  },
  modalMark: {
    width: 62,
    height: 62,
    borderRadius: 21,
    backgroundColor: colors.berrySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 17,
  },
  notificationsHeader: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  notificationsKicker: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.3,
  },
  notificationsTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 23,
    marginTop: 4,
  },
  notificationsClose: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.surfaceWarm,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationsCloseText: {
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 24,
    lineHeight: 26,
  },
  notificationsList: {
    alignSelf: "stretch",
    gap: 8,
  },
  notificationItem: {
    borderRadius: 16,
    padding: 14,
    backgroundColor: colors.surfaceWarm,
  },
  notificationItemUnread: {
    backgroundColor: colors.berrySoft,
  },
  notificationItemTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  notificationItemTitle: {
    flex: 1,
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  notificationUnreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.berry,
    marginTop: 4,
  },
  notificationItemBody: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 5,
  },
  notificationItemTime: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 10,
    marginTop: 7,
  },
  modalCalendar: {
    width: 31,
    height: 32,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.berry,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  modalCalendarTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 7,
    backgroundColor: colors.berry,
  },
  modalCalendarDate: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 12,
    marginTop: 6,
  },
  modalTitle: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 24,
    letterSpacing: -0.5,
    textAlign: "center",
  },
  modalBody: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 7,
    maxWidth: 320,
  },
  bookingSummary: {
    alignSelf: "stretch",
    marginTop: 22,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceWarm,
    paddingHorizontal: 16,
  },
  summaryRow: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryLabel: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    flexShrink: 0,
  },
  summaryValue: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
    marginLeft: 12,
    textAlign: "right",
  },
  summaryDivider: {
    height: 1,
    backgroundColor: colors.line,
  },
  modalPrimary: {
    width: "100%",
    height: 54,
    borderRadius: 17,
    backgroundColor: colors.berry,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
  },
  cancelPrimary: {
    width: "100%",
    height: 54,
    borderRadius: 17,
    backgroundColor: colors.coral,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 22,
  },
  modalActionDisabled: {
    opacity: 0.58,
  },
  modalPrimaryText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  modalSecondary: {
    width: "100%",
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  modalButtonContainer: {
    alignSelf: "stretch",
  },
  modalSecondaryText: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  assessmentMarkText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 22,
  },
  finalResultMark: {
    color: colors.success,
    fontFamily: fonts.bold,
    fontSize: 22,
  },
  successMark: {
    backgroundColor: colors.successSoft,
  },
  successCheck: {
    width: 23,
    height: 12,
    borderLeftWidth: 4,
    borderBottomWidth: 4,
    borderColor: colors.success,
    transform: [{ rotate: "-45deg" }, { translateY: -2 }],
  },
  cancelMark: {
    backgroundColor: colors.coralSoft,
  },
  cancelLineOne: {
    position: "absolute",
    width: 25,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.coral,
    transform: [{ rotate: "45deg" }],
  },
  cancelLineTwo: {
    position: "absolute",
    width: 25,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.coral,
    transform: [{ rotate: "-45deg" }],
  },
});
