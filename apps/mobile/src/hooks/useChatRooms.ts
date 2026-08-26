import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AuthSession,
  BackendMessage,
  BackendRoom,
  BackendRoomMember,
  backend,
} from "../services/backendApi";
import {
  ChatMessageEvent,
  ChatRoomEvent,
  createChatRealtimeClient,
} from "../services/chatRealtimeService";

type RealtimeClient = ReturnType<typeof createChatRealtimeClient>;

export function useChatRooms(session: AuthSession | null) {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<BackendRoom[]>([]);
  const [members, setMembers] = useState<BackendRoomMember[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<BackendMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const [connected, setConnected] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const realtimeRef = useRef<RealtimeClient | null>(null);

  const selectedRoom = useMemo(
    () => rooms.find((room) => room.id === selectedRoomId) ?? null,
    [rooms, selectedRoomId],
  );

  const loadRooms = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setStatusMessage(null);
    try {
      const me = await backend.me(session);
      setCurrentUserId(me.id);
      const nextRooms = await backend.rooms(me.id, session);
      setRooms(nextRooms);
      setSelectedRoomId((current) => current ?? nextRooms[0]?.id ?? null);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Không tải được phòng chat.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (!session || !selectedRoomId) {
      setMessages([]);
      setMembers([]);
      realtimeRef.current?.disconnect();
      realtimeRef.current = null;
      return;
    }

    let cancelled = false;

    const applyMessageEvent = (event: ChatMessageEvent) => {
      if (event.roomId !== selectedRoomId) return;
      setMessages((current) => {
        if (event.type === "MESSAGE_DELETED" && event.messageId) {
          return current.filter((item) => item.id !== event.messageId);
        }
        if (event.type === "MESSAGE_UPDATED" && event.messageId) {
          return current.map((item) =>
            item.id === event.messageId && event.content
              ? { ...item, content: event.content }
              : item,
          );
        }
        if (event.type === "MESSAGE_CREATED" && event.messageId) {
          if (current.some((item) => item.id === event.messageId)) return current;
          return [
            ...current,
            {
              id: event.messageId,
              roomId: event.roomId,
              senderId: event.userId ?? "",
              content: event.content ?? "",
              createdAt: new Date().toISOString(),
            },
          ];
        }
        return current;
      });
    };

    const applyRoomEvent = (event: ChatRoomEvent) => {
      if (event.roomId !== selectedRoomId) return;
      setStatusMessage(event.message ?? event.type);
      if (
        event.type === "MEMBER_JOINED" ||
        event.type === "MEMBER_LEFT" ||
        event.type === "MEMBER_KICKED" ||
        event.type === "ROLE_CHANGED" ||
        event.type === "OWNER_TRANSFERRED"
      ) {
        void backend.roomMembers(selectedRoomId, session).then(setMembers).catch(() => {});
      }
    };

    async function connectRoom() {
      setLoading(true);
      setStatusMessage(null);
      try {
        const [nextMessages, nextMembers] = await Promise.all([
          backend.messages(selectedRoomId!, session!),
          backend.roomMembers(selectedRoomId!, session!),
        ]);
        if (cancelled) return;
        setMessages(nextMessages);
        setMembers(nextMembers);

        realtimeRef.current?.disconnect();
        const realtime = createChatRealtimeClient(selectedRoomId!, session!, {
          onMessage: applyMessageEvent,
          onRoomEvent: applyRoomEvent,
          onRead: () => {},
          onReaction: () => {},
          onAttachment: () => {},
          onStatusChange: setConnected,
          onError: setStatusMessage,
        });
        realtimeRef.current = realtime;
        realtime.connect();
      } catch (error) {
        if (!cancelled) {
          setStatusMessage(error instanceof Error ? error.message : "Không tải được tin nhắn.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void connectRoom();

    return () => {
      cancelled = true;
      realtimeRef.current?.disconnect();
      realtimeRef.current = null;
    };
  }, [selectedRoomId, session]);

  const sendMessage = useCallback(
    (content: string) => {
      if (!currentUserId || !content.trim()) return false;
      if (!realtimeRef.current) {
        setStatusMessage("Chat chưa kết nối realtime, vui lòng chờ trạng thái Live.");
        return false;
      }
      return realtimeRef.current.sendMessage(currentUserId, content.trim());
    },
    [currentUserId],
  );

  const startDirectChatByPhone = useCallback(
    async (phone: string) => {
      if (!session || !currentUserId || !phone.trim()) return;
      setStartingChat(true);
      setStatusMessage(null);
      try {
        const user = await backend.findUserByPhone(phone.trim(), session);
        const room = await backend.createDirectRoom(currentUserId, user.id, session);
        setRooms((current) => {
          const exists = current.some((item) => item.id === room.id);
          return exists ? current : [room, ...current];
        });
        setSelectedRoomId(room.id);
        setStatusMessage(`Đã mở chat với ${user.phone}`);
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : "Không tìm thấy số điện thoại.");
      } finally {
        setStartingChat(false);
      }
    },
    [currentUserId, session],
  );

  return {
    connected,
    currentUserId,
    loading,
    members,
    messages,
    refresh: loadRooms,
    rooms,
    selectedRoom,
    selectedRoomId,
    sendMessage,
    setSelectedRoomId,
    startDirectChatByPhone,
    startingChat,
    statusMessage,
  };
}
