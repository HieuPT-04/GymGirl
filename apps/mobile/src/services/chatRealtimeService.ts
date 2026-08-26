import { Client, IMessage, StompSubscription } from "@stomp/stompjs";
import { backendApiUrl, type AuthSession } from "./backendApi";

export type MessageEventType =
  | "MESSAGE_CREATED"
  | "MESSAGE_UPDATED"
  | "MESSAGE_DELETED"
  | "MESSAGE_READ"
  | "REACTION_ADDED"
  | "REACTION_REMOVED"
  | "ATTACHMENT_ADDED";

export type RoomEventType =
  | "INVITE_CREATED"
  | "INVITE_CANCELLED"
  | "INVITE_REJECTED"
  | "MEMBER_JOINED"
  | "MEMBER_LEFT"
  | "MEMBER_KICKED"
  | "ROLE_CHANGED"
  | "OWNER_TRANSFERRED";

export type ChatMessageEvent = {
  type: MessageEventType;
  roomId: string;
  messageId?: string;
  userId?: string;
  content?: string;
  createdAt?: string;
  reaction?: string;
  attachmentId?: string;
};

export type ChatRoomEvent = {
  type: RoomEventType;
  roomId: string;
  userId?: string;
  message?: string;
};

export type ChatRealtimeHandlers = {
  onMessage?: (event: ChatMessageEvent) => void;
  onRead?: (event: ChatMessageEvent) => void;
  onReaction?: (event: ChatMessageEvent) => void;
  onAttachment?: (event: ChatMessageEvent) => void;
  onRoomEvent?: (event: ChatRoomEvent) => void;
  onStatusChange?: (connected: boolean) => void;
  onError?: (message: string) => void;
};

const websocketUrl = `${backendApiUrl.replace(/^http/, "ws")}/ws-native`;

function parseJson<T>(message: IMessage): T | null {
  try {
    return JSON.parse(message.body) as T;
  } catch {
    return null;
  }
}

export function createChatRealtimeClient(
  roomId: string,
  session: AuthSession,
  handlers: ChatRealtimeHandlers,
) {
  const subscriptions: StompSubscription[] = [];
  const client = new Client({
    connectHeaders: {
      Authorization: `Bearer ${session.accessToken}`,
    },
    reconnectDelay: 3000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    webSocketFactory: () => new WebSocket(websocketUrl),
    onConnect: () => {
      handlers.onStatusChange?.(true);
      subscriptions.push(
        client.subscribe(`/topic/rooms/${roomId}/messages`, (message) => {
          const event = parseJson<ChatMessageEvent>(message);
          if (event) handlers.onMessage?.(event);
        }),
        client.subscribe(`/topic/rooms/${roomId}/reads`, (message) => {
          const event = parseJson<ChatMessageEvent>(message);
          if (event) handlers.onRead?.(event);
        }),
        client.subscribe(`/topic/rooms/${roomId}/reactions`, (message) => {
          const event = parseJson<ChatMessageEvent>(message);
          if (event) handlers.onReaction?.(event);
        }),
        client.subscribe(`/topic/rooms/${roomId}/attachments`, (message) => {
          const event = parseJson<ChatMessageEvent>(message);
          if (event) handlers.onAttachment?.(event);
        }),
        client.subscribe(`/topic/rooms/${roomId}/events`, (message) => {
          const event = parseJson<ChatRoomEvent>(message);
          if (event) handlers.onRoomEvent?.(event);
        }),
      );
    },
    onDisconnect: () => handlers.onStatusChange?.(false),
    onStompError: (frame) =>
      handlers.onError?.(frame.headers.message ?? "Kết nối chat bị lỗi."),
    onWebSocketClose: (event) => {
      console.log("[ChatRealtime] WebSocket closed", {
        url: websocketUrl,
        code: event.code,
        reason: event.reason,
        wasClean: event.wasClean,
      });
      handlers.onStatusChange?.(false);
    },
    onWebSocketError: (event) => {
      console.log("[ChatRealtime] WebSocket error", { url: websocketUrl, event });
      handlers.onError?.("Không thể kết nối realtime chat.");
    },
  });

  return {
    connect: () => client.activate(),
    disconnect: () => {
      subscriptions.forEach((subscription) => subscription.unsubscribe());
      subscriptions.length = 0;
      void client.deactivate();
      handlers.onStatusChange?.(false);
    },
    sendMessage: (senderId: string, content: string) => {
      if (!client.connected) {
        handlers.onError?.("Chat chưa kết nối realtime, vui lòng chờ trạng thái Live.");
        return false;
      }
      client.publish({
        destination: `/app/rooms/${roomId}/messages`,
        body: JSON.stringify({ senderId, content }),
      });
      return true;
    },
  };
}

export function createChatInboxRealtimeClient(
  userId: string,
  session: AuthSession,
  handlers: Pick<ChatRealtimeHandlers, "onMessage" | "onStatusChange" | "onError">,
) {
  const subscriptions: StompSubscription[] = [];
  const client = new Client({
    connectHeaders: {
      Authorization: `Bearer ${session.accessToken}`,
    },
    reconnectDelay: 3000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    webSocketFactory: () => new WebSocket(websocketUrl),
    onConnect: () => {
      handlers.onStatusChange?.(true);
      subscriptions.push(
        client.subscribe(`/topic/users/${userId}/messages`, (message) => {
          const event = parseJson<ChatMessageEvent>(message);
          if (event) handlers.onMessage?.(event);
        }),
      );
    },
    onDisconnect: () => handlers.onStatusChange?.(false),
    onStompError: (frame) =>
      handlers.onError?.(frame.headers.message ?? "Kết nối chat bị lỗi."),
    onWebSocketClose: () => handlers.onStatusChange?.(false),
    onWebSocketError: () => handlers.onError?.("Không thể kết nối realtime chat."),
  });

  return {
    connect: () => client.activate(),
    disconnect: () => {
      subscriptions.forEach((subscription) => subscription.unsubscribe());
      subscriptions.length = 0;
      void client.deactivate();
      handlers.onStatusChange?.(false);
    },
  };
}
