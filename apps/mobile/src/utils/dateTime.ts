import type { PtWorkSchedule } from "../data";

export const VIETNAM_TIME_ZONE = "Asia/Ho_Chi_Minh";

export const vietnamDateParts = (value: string) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: VIETNAM_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(new Date(value));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return { date: get("day"), month: get("month"), year: get("year") };
};

export const vietnamTime = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: VIETNAM_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));

export const vietnamIsoDate = (value: string) => {
  const parts = vietnamDateParts(value);
  return `${parts.year}-${parts.month}-${parts.date}`;
};

export const vietnamWeekday = (value: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    timeZone: VIETNAM_TIME_ZONE,
    weekday: "long",
  }).format(new Date(value));

export const availabilityScheduleFromApi = (
  ranges: Array<{ startsAt: string; endsAt: string; type: string }>,
): PtWorkSchedule =>
  ranges
    .filter((range) => range.type === "AVAILABLE")
    .reduce<PtWorkSchedule>((schedule, range) => {
      const day = vietnamWeekday(range.startsAt);
      const label = `${vietnamTime(range.startsAt)} — ${vietnamTime(range.endsAt)}`;
      schedule[day] = Array.from(
        new Set([...(schedule[day] ?? []), label]),
      ).sort();
      return schedule;
    }, {});

export const availabilityInstant = (fullDate: string, time: string) => {
  const [day, month, year] = fullDate.split(".");
  return new Date(`${year}-${month}-${day}T${time}:00+07:00`).toISOString();
};

export const daysFromWeekStart = (weekStart: string) => {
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

