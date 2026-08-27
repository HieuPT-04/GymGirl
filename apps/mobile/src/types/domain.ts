export type NotificationItem = {
  id: string;
  type?: string;
  title: string;
  body: string;
  time: string;
  targetType?: string | null;
  targetId?: string | null;
  unread?: boolean;
};
