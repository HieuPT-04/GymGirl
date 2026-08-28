import { useEffect, useState } from "react";
import { backend } from "../services/backendApi";
import type { AuthSession, BackendCoach, BackendCoachTimeRange } from "../types/api";
import type {
  ClassSessionHistory,
  FinalAssessment,
  PtEmploymentChangeRequest,
  PtEmploymentType,
  PtScheduleChangeRequest,
  PtWorkSchedule,
  ScheduleBooking,
  WeekDay,
} from "../data";
import { weekDays } from "../data";
import { coachClassBookingsFromApi, packageTypeFromApi } from "../mappers/bookingMapper";
import { finalAssessmentFromApi } from "../mappers/assessmentMapper";
import { notificationFromApi } from "../mappers/notificationMapper";
import {
  availabilityScheduleFromApi,
  daysFromWeekStart,
  vietnamDateParts,
  vietnamIsoDate,
  vietnamTime,
  vietnamWeekday,
} from "../utils/dateTime";
import type { NotificationItem } from "../types/domain";

const startOfVietnamDay = (isoDate: string) => new Date(`${isoDate}T00:00:00+07:00`).toISOString();
const endExclusiveOfVietnamDay = (isoDate: string) => {
  const date = new Date(`${isoDate}T00:00:00+07:00`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString();
};

export function usePtData(
  session: AuthSession | null,
  role: "customer" | "pt" | null,
  syncNonce: number,
) {
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [employmentType, setEmploymentType] = useState<PtEmploymentType>("PART_TIME");
  const [employmentRequest, setEmploymentRequest] = useState<PtEmploymentChangeRequest | null>(null);
  const [scheduleRequest, setScheduleRequest] = useState<PtScheduleChangeRequest | null>(null);
  const [scheduleRequests, setScheduleRequests] = useState<PtScheduleChangeRequest[]>([]);
  const [partTimeSchedule, setPartTimeSchedule] = useState<PtWorkSchedule>({});
  const [availabilityRanges, setAvailabilityRanges] = useState<BackendCoachTimeRange[]>([]);
  const [scheduleDays, setScheduleDays] = useState<WeekDay[]>(weekDays);
  const [assignedBookings, setAssignedBookings] = useState<ScheduleBooking[]>([]);
  const [classHistory, setClassHistory] = useState<ClassSessionHistory[]>([]);
  const [profile, setProfile] = useState<BackendCoach | null>(null);
  const [assessments, setAssessments] = useState<FinalAssessment[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!session || role !== "pt") return;
    setSyncing(true);
    setSyncError(null);
    setAssignedBookings([]);
    setClassHistory([]);
    setProfile(null);
    setAvailabilityRanges([]);
    setAssessments([]);
    setNotifications([]);
    Promise.all([
      backend.coachFinalAssessments(session),
      backend.coachProfile(session),
      backend.coachChangeRequests(session),
      backend.notifications(session),
    ])
      .then(async ([assessmentQueue, coach, changeRequests, remoteNotifications]) => {
        const scheduleWeeks = await backend.currentScheduleWeeks(coach.branchId, session);
        const targetWeek = scheduleWeeks.next ?? scheduleWeeks.current;
        const weekStart = scheduleWeeks.current?.weekStart ?? targetWeek?.weekStart;
        const weekEnd = scheduleWeeks.next?.weekEnd ?? scheduleWeeks.current?.weekEnd ?? targetWeek?.weekEnd;
        const from = weekStart ? startOfVietnamDay(weekStart) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const to = weekEnd ? endExclusiveOfVietnamDay(weekEnd) : new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString();
        const [classes, ranges] = await Promise.all([
          backend.coachClasses(from, to, session),
          backend.coachSchedule(coach.id, from, to, session),
        ]);
        console.log("[PT] loaded classes", {
          coachId: coach.id,
          from,
          to,
          classCount: classes.length,
          classes: classes.map((item) => ({
            id: item.id,
            status: item.status,
            startsAt: item.startsAt,
            bookings: item.bookings.length,
          })),
        });
        if (targetWeek) setScheduleDays(daysFromWeekStart(targetWeek.weekStart));
        setProfile(coach);
        setNotifications(remoteNotifications.map(notificationFromApi));
        setEmploymentType(coach.employmentType);
        const pendingEmployment = changeRequests.find(
          (item) => item.status === "PENDING" && item.type === "EMPLOYMENT_TYPE",
        );
        const pendingLeave = changeRequests.find(
          (item) => item.status === "PENDING" && item.type === "LEAVE",
        );
        const leaveRequests = changeRequests
          .filter((item) => item.type === "LEAVE")
          .map((item) => ({
            id: item.id,
            type: "SHIFT_CHANGE" as const,
            day: item.startsAt ? vietnamWeekday(item.startsAt) : "Ngày nghỉ",
            slots:
              item.startsAt && item.endsAt
                ? [`${vietnamTime(item.startsAt)} — ${vietnamTime(item.endsAt)}`]
                : [],
            status: item.status,
            startsAt: item.startsAt ?? undefined,
            endsAt: item.endsAt ?? undefined,
            reason: item.reason,
            createdAt: item.createdAt,
            reviewedAt: item.reviewedAt ?? null,
            reviewReason: item.reviewReason ?? null,
          }));
        setEmploymentRequest(
          pendingEmployment?.targetEmploymentType
            ? { target: pendingEmployment.targetEmploymentType, status: "PENDING" }
            : null,
        );
        setScheduleRequest(
          pendingLeave
            ? {
                id: pendingLeave.id,
                type: "SHIFT_CHANGE",
                day: pendingLeave.startsAt ? vietnamWeekday(pendingLeave.startsAt) : "Ngày nghỉ",
                slots:
                  pendingLeave.startsAt && pendingLeave.endsAt
                    ? [`${vietnamTime(pendingLeave.startsAt)} — ${vietnamTime(pendingLeave.endsAt)}`]
                    : [],
                status: "PENDING",
                startsAt: pendingLeave.startsAt ?? undefined,
                endsAt: pendingLeave.endsAt ?? undefined,
                reason: pendingLeave.reason,
                createdAt: pendingLeave.createdAt,
                reviewReason: pendingLeave.reviewReason ?? null,
              }
            : null,
        );
        setScheduleRequests(leaveRequests);
        if (coach.employmentType === "PART_TIME") {
          const targetWeekRanges = targetWeek
            ? ranges.filter((range) => {
                const date = vietnamIsoDate(range.startsAt);
                return date >= targetWeek.weekStart && date <= targetWeek.weekEnd;
              })
            : [];
          setAvailabilityRanges(targetWeekRanges.filter((range) => range.type === "AVAILABLE"));
          setPartTimeSchedule(availabilityScheduleFromApi(targetWeekRanges));
        } else {
          setAvailabilityRanges([]);
          setPartTimeSchedule({});
        }
        const activeClasses = classes.filter((item) =>
          ["DRAFT", "PUBLISHED", "IN_PROGRESS"].includes(item.status),
        );
        setAssignedBookings(
          activeClasses
            .flatMap(coachClassBookingsFromApi)
            .filter((booking) => !["CANCELLED", "COMPLETED"].includes(booking.rawStatus)),
        );
        setClassHistory(
          classes
            .filter((item) => item.status === "CLOSED")
            .map((item) => {
              const bookings = coachClassBookingsFromApi(item);
              return {
                id: item.id,
                date: bookings[0]?.fullDate ?? vietnamDateParts(item.startsAt).date,
                time: `${vietnamTime(item.startsAt)} — ${vietnamTime(item.endsAt)}`,
                packageName:
                  packageTypeFromApi(item.planCode) === "GROUP_1_5"
                    ? "Gói nhóm 1:5"
                    : packageTypeFromApi(item.planCode) === "SEMI_PRIVATE_1_2"
                      ? "Gói nhóm nhỏ 1:2"
                      : "Gói cá nhân 1:1",
                coach: "PT đang đăng nhập",
                attended: item.bookings.filter((booking) => booking.status === "COMPLETED").length,
                noShow: item.bookings.filter((booking) => booking.status === "NO_SHOW").length,
                note: "Kết quả đã được chốt và lưu trên hệ thống.",
                completedAt: "Đã chốt",
                members: item.bookings.map((booking) => ({
                  id: booking.id,
                  name: booking.customerName,
                  status: booking.status === "NO_SHOW" ? "NO_SHOW" : "CHECKED_IN",
                })),
              };
            }),
        );
        setAssessments(assessmentQueue.map(finalAssessmentFromApi));
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : "Vui lòng thử lại.";
        setSyncError(message);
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
      .finally(() => setSyncing(false));
  }, [session, role, syncNonce]);

  return {
    syncing,
    syncError,
    employmentType,
    setEmploymentType,
    employmentRequest,
    setEmploymentRequest,
    scheduleRequest,
    setScheduleRequest,
    scheduleRequests,
    setScheduleRequests,
    partTimeSchedule,
    setPartTimeSchedule,
    availabilityRanges,
    setAvailabilityRanges,
    scheduleDays,
    setScheduleDays,
    assignedBookings,
    setAssignedBookings,
    classHistory,
    setClassHistory,
    profile,
    setProfile,
    assessments,
    setAssessments,
    notifications,
    setNotifications,
  };
}
