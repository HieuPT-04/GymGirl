import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AuthSession,
  BackendDirectChatInvite,
  BackendMessage,
  BackendRoom,
  BackendRoomMember,
  BackendUserSummary,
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
  const [pendingInvites, setPendingInvites] = useState<BackendDirectChatInvite[]>([]);
  const [members, setMembers] = useState<BackendRoomMember[]>([]);
  const [roomMembersByRoomId, setRoomMembersByRoomId] = useState<Record<string, BackendRoomMember[]>>({});
  const [userSummaries, setUserSummaries] = useState<Record<string, BackendUserSummary>>({});
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<BackendMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const [connected, setConnected] = useState(false);
  const [peerOnlineByUserId, setPeerOnlineByUserId] = useState<Record<string, boolean>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const realtimeRef = useRef<RealtimeClient | null>(null);

  const selectedRoom = useMemo(
    () => rooms.find((room) => room.id === selectedRoomId) ?? null,
    [rooms, selectedRoomId],
  );

  const mergeMessages = useCallback((nextMessages: BackendMessage[]) => {
    setMessages((current) => {
      const byId = new Map(current.map((message) => [message.id, message]));
      nextMessages.forEach((message) => {
        byId.set(message.id, message);
      });
      return Array.from(byId.values()).sort((left, right) => {
        const leftTime = left.createdAt ? new Date(left.createdAt).getTime() : 0;
        const rightTime = right.createdAt ? new Date(right.createdAt).getTime() : 0;
        return leftTime - rightTime;
      });
    });
  }, []);

  const loadRooms = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setStatusMessage(null);
    try {
      const me = await backend.me(session);
      setCurrentUserId(me.id);
      const nextRooms = await backend.rooms(me.id, session);
      const nextInvites = await backend.directChatInvites(session);
      const roomMembersEntries = await Promise.all(
        nextRooms.map(async (room) => {
          const roomMembers = await backend.roomMembers(room.id, session);
          return [room.id, roomMembers] as const;
        }),
      );
      const nextMembersByRoomId = Object.fromEntries(roomMembersEntries);
      const userIds = Array.from(
        new Set(
          roomMembersEntries
            .flatMap(([, roomMembers]) => roomMembers.map((member) => member.userId))
            .filter((userId) => userId !== me.id),
        ),
      );
      const summaries = userIds.length ? await backend.userSummaries(userIds, session) : [];
      setRooms(nextRooms);
      setPendingInvites(nextInvites);
      setRoomMembersByRoomId(nextMembersByRoomId);
      setUserSummaries(Object.fromEntries(summaries.map((summary) => [summary.id, summary])));
      setSelectedRoomId((current) =>
        current && nextRooms.some((room) => room.id === current) ? current : null,
      );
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
        void backend.roomMembers(selectedRoomId, session).then((nextMembers) => {
          setMembers(nextMembers);
          setRoomMembersByRoomId((current) => ({
            ...current,
            [selectedRoomId]: nextMembers,
          }));
        }).catch(() => {});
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
        mergeMessages(nextMessages);
        setMembers(nextMembers);
        setRoomMembersByRoomId((current) => ({
          ...current,
          [selectedRoomId!]: nextMembers,
        }));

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
  }, [mergeMessages, selectedRoomId, session]);

  useEffect(() => {
    if (!session || !selectedRoomId) return;

    const intervalId = setInterval(() => {
      void backend.messages(selectedRoomId, session)
        .then(mergeMessages)
        .catch(() => {});
    }, connected ? 10000 : 2000);

    return () => clearInterval(intervalId);
  }, [connected, mergeMessages, selectedRoomId, session]);

  useEffect(() => {
    if (!session || !currentUserId) return;

    const readPeerPresence = async () => {
      const peerIds = Array.from(
        new Set(
          Object.values(roomMembersByRoomId)
            .flatMap((roomMembers) => roomMembers)
            .map((member) => member.userId)
            .filter((userId) => userId !== currentUserId),
        ),
      );
      if (peerIds.length === 0) return;
      const presences = await Promise.all(
        peerIds.map((userId) => backend.userPresence(userId, session).catch(() => null)),
      );
      const onlineByUserId = Object.fromEntries(
        presences
          .filter((presence) => presence !== null)
          .map((presence) => [presence.userId, presence.online]),
      );
      if (__DEV__ && Object.keys(onlineByUserId).length > 0) {
        console.log("[ChatPresence] peers:", onlineByUserId);
      }
      if (Object.keys(onlineByUserId).length > 0) {
          setPeerOnlineByUserId((current) => ({
            ...current,
            ...onlineByUserId,
          }));
      }
    };

    void readPeerPresence();
    const intervalId = setInterval(readPeerPresence, 3000);
    return () => clearInterval(intervalId);
  }, [currentUserId, roomMembersByRoomId, session]);

  const sendMessage = useCallback(
    async (content: string) => {
      if (!currentUserId || !content.trim()) return false;
      if (realtimeRef.current?.sendMessage(currentUserId, content.trim())) {
        return true;
      }

      if (!session || !selectedRoomId) return false;

      try {
        const saved = await backend.sendMessage(
          selectedRoomId,
          currentUserId,
          content.trim(),
          session,
        );
        setMessages((current) => {
          if (current.some((item) => item.id === saved.id)) return current;
          return [...current, saved];
        });
        setStatusMessage(null);
        return true;
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : "Không gửi được tin nhắn.");
        return false;
      }
    },
    [currentUserId, selectedRoomId, session],
  );

  const startDirectChatByPhone = useCallback(
    async (phone: string) => {
      if (!session || !currentUserId || !phone.trim()) return;
      setStartingChat(true);
      setStatusMessage(null);
      try {
        const user = await backend.findUserByPhone(phone.trim(), session);
        await backend.createDirectChatInvite(user.id, session);
        setUserSummaries((current) => ({
          ...current,
          [user.id]: user,
        }));
        setStatusMessage(`Đã gửi lời mời chat đến ${user.displayName}`);
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : "Không gửi được lời mời chat.");
      } finally {
        setStartingChat(false);
      }
    },
    [currentUserId, session],
  );

  const acceptInvite = useCallback(
    async (inviteId: string) => {
      if (!session) return;
      setStartingChat(true);
      setStatusMessage(null);
      try {
        const accepted = await backend.acceptDirectChatInvite(inviteId, session);
        setPendingInvites((current) => current.filter((item) => item.id !== inviteId));
        setRooms((current) => {
          const exists = current.some((item) => item.id === accepted.room.id);
          return exists ? current : [accepted.room, ...current];
        });
        setUserSummaries((current) => ({
          ...current,
          [accepted.invite.inviter.id]: accepted.invite.inviter,
          [accepted.invite.invitedUser.id]: accepted.invite.invitedUser,
        }));
        setSelectedRoomId(accepted.room.id);
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : "Không chấp nhận được lời mời.");
      } finally {
        setStartingChat(false);
      }
    },
    [session],
  );

  const rejectInvite = useCallback(
    async (inviteId: string) => {
      if (!session) return;
      setStartingChat(true);
      setStatusMessage(null);
      try {
        await backend.rejectDirectChatInvite(inviteId, session);
        setPendingInvites((current) => current.filter((item) => item.id !== inviteId));
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : "Không từ chối được lời mời.");
      } finally {
        setStartingChat(false);
      }
    },
    [session],
  );

  return {
    connected,
    acceptInvite,
    currentUserId,
    loading,
    members,
    messages,
    pendingInvites,
    peerOnlineByUserId,
    refresh: loadRooms,
    roomMembersByRoomId,
    rooms,
    selectedRoom,
    selectedRoomId,
    sendMessage,
    setSelectedRoomId,
    startDirectChatByPhone,
    startingChat,
    statusMessage,
    userSummaries,
    rejectInvite,
  };
}
