import type { NotificationItem } from "../../types/domain";
import type { Role, TabKey } from "../../types/navigation";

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

