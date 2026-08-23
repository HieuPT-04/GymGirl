import { useState } from "react";
import { backend } from "../services/backendApi";
import type { AuthSession } from "../types/api";
import type { NotificationItem } from "../types/domain";
import { isBackendId } from "../utils/validators";

export function useNotifications(initial: NotificationItem[] = []) {
  const [notifications, setNotifications] = useState(initial);

  const markRead = async (item: NotificationItem, session: AuthSession | null) => {
    if (item.unread && isBackendId(item.id)) {
      if (!session) throw new Error("Phiên đăng nhập đã hết hạn");
      await backend.markNotificationRead(item.id, session);
    }
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === item.id ? { ...notification, unread: false } : notification,
      ),
    );
  };

  const markAllRead = async (session: AuthSession | null) => {
    if (!session) throw new Error("Phiên đăng nhập đã hết hạn");
    await backend.markAllNotificationsRead(session);
    setNotifications((current) => current.map((item) => ({ ...item, unread: false })));
  };

  return { notifications, setNotifications, markRead, markAllRead };
}

