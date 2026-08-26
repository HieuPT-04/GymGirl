import type { NotificationItem } from "../../types/domain";
import type { Role, TabKey } from "../../types/navigation";

export type WorkoutReminderPayload = {
  type?: unknown;
  bookingId?: unknown;
  classSessionId?: unknown;
  targetType?: unknown;
  targetId?: unknown;
};

export const isWorkoutReminderPayload = (
  data: WorkoutReminderPayload | null | undefined,
) => data?.type === "WORKOUT_REMINDER";

export const tabForRemoteNotification = (
  data: WorkoutReminderPayload | null | undefined,
  role: Role | null,
): TabKey | null => {
  if (!isWorkoutReminderPayload(data)) return null;
  return role === "pt" ? "ptClasses" : "calendar";
};

export const tabForNotification = (
  item: NotificationItem,
  role: Role | null,
): TabKey => {
  if (role === "pt") {
    return item.title.includes("Kết quả") || item.title.includes("đánh giá")
      ? "ptAssessment"
      : "ptClasses";
  }
  return item.title.includes("Kết quả") ? "progress" : "calendar";
};
