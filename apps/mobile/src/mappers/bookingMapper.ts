import type { BackendBooking, BackendCoachClass, BackendScheduleSlot } from "../types/api";
import type { HistoryBooking, ScheduleBooking, TrainingSlot, WeekDay } from "../data";
import { vietnamDateParts, vietnamTime, vietnamWeekday } from "../utils/dateTime";

export const packageTypeFromApi = (planCode: string): TrainingSlot["packageType"] => {
  if (planCode === "GROUP_1_TO_5") return "GROUP_1_5";
  if (planCode === "SMALL_GROUP_1_TO_2") return "SEMI_PRIVATE_1_2";
  return "PRIVATE_1_1";
};

export const capacityFromPlanCode = (planCode: string) => {
  if (planCode === "GROUP_1_TO_5") return 5;
  if (planCode === "SMALL_GROUP_1_TO_2") return 2;
  return 1;
};

export const bookingFromApi = (booking: BackendBooking): ScheduleBooking => {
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
    day: vietnamWeekday(booking.startsAt),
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

export const coachClassBookingsFromApi = (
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
    day: vietnamWeekday(coachClass.startsAt),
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

export const slotFromApi = (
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

export const fillMissingBookingSlots = (
  slots: TrainingSlot[],
  days: WeekDay[],
  planCode: string,
): TrainingSlot[] => {
  const total = capacityFromPlanCode(planCode);
  const hours = Array.from(
    new Set(slots.map((slot) => Number(slot.time.slice(0, 2))).filter(Number.isFinite)),
  ).sort((left, right) => left - right);
  const effectiveHours = hours.length
    ? hours
    : Array.from({ length: 17 }, (_, index) => index + 5);
  const slotKeys = new Set(slots.map((slot) => `${slot.fullDate}|${slot.time}`));
  const fallbackSlots = days.flatMap((day) =>
    effectiveHours
      .filter((hour) => !slotKeys.has(`${day.fullDate}|${String(hour).padStart(2, "0")}:00`))
      .map((hour) => {
        const time = `${String(hour).padStart(2, "0")}:00`;
        const [date, month, year] = day.fullDate.split(".");
        const startsAt = `${year}-${month}-${date}T${time}:00+07:00`;
        return {
          id: startsAt,
          fullDate: day.fullDate,
          time,
          endTime: `${String(hour + 1).padStart(2, "0")}:00`,
          available: total,
          total,
          status: "available" as const,
          note: "Đang nhận đăng ký",
          packageType: packageTypeFromApi(planCode),
          bookingStatus: undefined,
        };
      }),
  );
  return [...slots, ...fallbackSlots].sort((left, right) =>
    `${left.fullDate}|${left.time}`.localeCompare(`${right.fullDate}|${right.time}`),
  );
};

export const historyBookingFromApi = (
  booking: BackendBooking,
  result: string,
): HistoryBooking => {
  const date = vietnamDateParts(booking.startsAt);
  return {
    id: booking.id,
    date: `${date.date}.${date.month}.${date.year}`,
    time: vietnamTime(booking.startsAt),
    result,
    note: "Đồng bộ từ hệ thống",
  };
};
