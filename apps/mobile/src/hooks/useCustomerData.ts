import { useEffect, useMemo, useState } from "react";
import { backend } from "../services/backendApi";
import type { BackendCustomerProfile } from "../types/api";
import type {
  FinalAssessment,
  HistoryBooking,
  Measurement,
  ScheduleBooking,
  TrainingSlot,
  WeekDay,
} from "../data";
import { weekDays } from "../data";
import { bookingFromApi, fillMissingBookingSlots, historyBookingFromApi, slotFromApi } from "../mappers/bookingMapper";
import {
  customerAssessmentHistoryFromApi,
  customerFinalAssessmentFromApi,
  measurementHistoryFromApi,
} from "../mappers/assessmentMapper";
import { notificationFromApi } from "../mappers/notificationMapper";
import { daysFromWeekStart } from "../utils/dateTime";
import type { AuthSession } from "../types/api";
import type { NotificationItem } from "../types/domain";

export function useCustomerData(
  session: AuthSession | null,
  role: "customer" | "pt" | null,
  syncNonce: number,
) {
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [profile, setProfile] = useState<BackendCustomerProfile | null>(null);
  const [slots, setSlots] = useState<TrainingSlot[]>([]);
  const [bookingDays, setBookingDays] = useState<WeekDay[]>(weekDays);
  const [upcoming, setUpcoming] = useState<ScheduleBooking[]>([]);
  const [history, setHistory] = useState<HistoryBooking[]>([]);
  const [cancelledBookings, setCancelledBookings] = useState<HistoryBooking[]>([]);
  const [noShowBookings, setNoShowBookings] = useState<HistoryBooking[]>([]);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [selectedDayFallback, setSelectedDayFallback] = useState<string | null>(null);

  useEffect(() => {
    if (!session || role !== "customer") return;
    setSyncing(true);
    setSyncError(null);
    setProfile(null);
    setSlots([]);
    setUpcoming([]);
    setHistory([]);
    setCancelledBookings([]);
    setNoShowBookings([]);
    setMeasurements([]);
    setNotifications([]);
    Promise.all([
      backend.customerProfile(session),
      backend.schedule("current", session),
      backend.bookings(session),
      backend.notifications(session),
    ])
      .then(([nextProfile, schedule, bookings, remoteNotifications]) => {
        const days = daysFromWeekStart(schedule.weekStart);
        const currentPackageBookings = nextProfile.currentPackage
          ? bookings.filter(
              (booking) => booking.customerPackageId === nextProfile.currentPackage?.id,
            )
          : [];
        setProfile(nextProfile);
        setMeasurements(measurementHistoryFromApi(nextProfile));
        setSlots(fillMissingBookingSlots(
          schedule.slots.map((slot) => slotFromApi(slot, schedule.planCode)),
          days,
          schedule.planCode,
        ));
        setBookingDays(days);
        setSelectedDayFallback(days[0]?.id ?? null);
        setNotifications(remoteNotifications.map(notificationFromApi));
        const now = Date.now();
        setUpcoming(
          currentPackageBookings
            .filter((booking) => ["REGISTERED", "ASSIGNED"].includes(booking.status))
            .filter((booking) => new Date(booking.startsAt).getTime() > now)
            .map(bookingFromApi),
        );
        setHistory(
          currentPackageBookings
            .filter((booking) => booking.status === "COMPLETED")
            .map((booking) => historyBookingFromApi(booking, "Hoàn thành")),
        );
        setCancelledBookings(
          currentPackageBookings
            .filter((booking) => ["CANCELLED", "EXPIRED"].includes(booking.status))
            .map((booking) => historyBookingFromApi(booking, booking.status === "EXPIRED" ? "Đã hết hạn" : "Đã hủy")),
        );
        setNoShowBookings(
          currentPackageBookings
            .filter((booking) => booking.status === "NO_SHOW")
            .map((booking) => historyBookingFromApi(booking, "Không đến")),
        );
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : "Vui lòng tải lại.";
        setSyncError(message);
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
      .finally(() => setSyncing(false));
  }, [session, role, syncNonce]);

  const currentAssessment = useMemo(
    () => (profile ? customerFinalAssessmentFromApi(profile) : undefined),
    [profile],
  );
  const assessmentHistory = useMemo(
    () => (profile ? customerAssessmentHistoryFromApi(profile) : []),
    [profile],
  );

  return {
    syncing,
    syncError,
    profile,
    setProfile,
    slots,
    setSlots,
    bookingDays,
    setBookingDays,
    selectedDayFallback,
    upcoming,
    setUpcoming,
    history,
    setHistory,
    cancelledBookings,
    setCancelledBookings,
    noShowBookings,
    setNoShowBookings,
    measurements,
    assessments: assessmentHistory,
    currentAssessment,
    notifications,
    setNotifications,
  };
}
