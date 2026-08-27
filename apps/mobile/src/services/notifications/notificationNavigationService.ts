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
  if (!data?.type && !data?.targetType) return null;
  if (role === "pt") {
    return data.targetType === "FINAL_ASSESSMENT" ? "ptAssessment" : "ptClasses";
  }
  if (data.targetType === "FINAL_ASSESSMENT") return "progress";
  if (data.targetType === "CUSTOMER_PACKAGE" || data.targetType === "PAYMENT") return "home";
  if (isWorkoutReminderPayload(data) || data.targetType === "BOOKING") return "calendar";
  return "calendar";
};

export const tabForNotification = (
  item: NotificationItem,
  role: Role | null,
): TabKey => {
  if (role === "pt") {
    return item.targetType === "FINAL_ASSESSMENT" ? "ptAssessment" : "ptClasses";
  }
  if (item.targetType === "FINAL_ASSESSMENT") return "progress";
  if (item.targetType === "CUSTOMER_PACKAGE" || item.targetType === "PAYMENT") return "home";
  return "calendar";
};
