import { request } from "./client";
import type { AuthSession, BackendNotification } from "../types/api";

export const notificationApi = {
  notifications: (session: AuthSession) => request<BackendNotification[]>("/me/notifications", {}, session),
  markNotificationRead: (notificationId: string, session: AuthSession) =>
    request<BackendNotification>(`/me/notifications/${notificationId}/read`, { method: "PATCH" }, session),
  markAllNotificationsRead: (session: AuthSession) =>
    request<void>("/me/notifications/read-all", { method: "PATCH" }, session),
};

