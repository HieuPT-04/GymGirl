import type { BackendNotification } from "../types/api";
import type { NotificationItem } from "../types/domain";
import { VIETNAM_TIME_ZONE } from "../utils/dateTime";

export const notificationFromApi = (
  notification: BackendNotification,
): NotificationItem => ({
  id: notification.id,
  type: notification.type,
  title: notification.title,
  body: notification.body,
  targetType: notification.targetType,
  targetId: notification.targetId,
  time: new Intl.DateTimeFormat("vi-VN", {
    timeZone: VIETNAM_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(notification.createdAt)),
  unread: !notification.readAt,
});
