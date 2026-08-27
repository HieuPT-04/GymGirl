import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs';
import { api, getStoredSession } from './api';

export type ChatMessageEvent = {
  type: 'MESSAGE_CREATED' | 'MESSAGE_UPDATED' | 'MESSAGE_DELETED' | 'MESSAGE_READ' | 'REACTION_ADDED' | 'REACTION_REMOVED' | 'ATTACHMENT_ADDED';
  roomId: string;
  messageId?: string;
  userId?: string;
  content?: string;
  createdAt?: string;
};

type Handlers = {
  onMessage?: (event: ChatMessageEvent) => void;
  onStatusChange?: (connected: boolean) => void;
  onError?: (message: string) => void;
};

const websocketUrl = `${String(api.defaults.baseURL ?? '').replace(/^http/, 'ws')}/ws-native`;

function parseJson<T>(message: IMessage): T | null {
  try {
    return JSON.parse(message.body) as T;
  } catch {
    return null;
  }
}

function client(handlers: Handlers) {
  const session = getStoredSession();
  return new Client({
    connectHeaders: session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {},
    reconnectDelay: 3000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    webSocketFactory: () => new WebSocket(websocketUrl),
    onDisconnect: () => handlers.onStatusChange?.(false),
    onStompError: (frame) => handlers.onError?.(frame.headers.message ?? 'Kết nối chat bị lỗi.'),
    onWebSocketClose: () => handlers.onStatusChange?.(false),
    onWebSocketError: () => handlers.onError?.('Không thể kết nối realtime chat.'),
  });
}

export function createAdminInboxRealtimeClient(userId: string, handlers: Handlers) {
  const subscriptions: StompSubscription[] = [];
  const stomp = client(handlers);
  stomp.onConnect = () => {
    handlers.onStatusChange?.(true);
    subscriptions.push(stomp.subscribe(`/topic/users/${userId}/messages`, (message) => {
      const event = parseJson<ChatMessageEvent>(message);
      if (event) handlers.onMessage?.(event);
    }));
  };
  return {
    connect: () => stomp.activate(),
    disconnect: () => {
      subscriptions.forEach((subscription) => subscription.unsubscribe());
      subscriptions.length = 0;
      void stomp.deactivate();
      handlers.onStatusChange?.(false);
    },
  };
}

export function createAdminRoomRealtimeClient(roomId: string, handlers: Handlers) {
  const subscriptions: StompSubscription[] = [];
  const stomp = client(handlers);
  stomp.onConnect = () => {
    handlers.onStatusChange?.(true);
    subscriptions.push(stomp.subscribe(`/topic/rooms/${roomId}/messages`, (message) => {
      const event = parseJson<ChatMessageEvent>(message);
      if (event) handlers.onMessage?.(event);
    }));
  };
  return {
    connect: () => stomp.activate(),
    disconnect: () => {
      subscriptions.forEach((subscription) => subscription.unsubscribe());
      subscriptions.length = 0;
      void stomp.deactivate();
      handlers.onStatusChange?.(false);
    },
  };
}
