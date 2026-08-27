import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DeviceEventEmitter } from "react-native";
import {
  AuthSession,
  BackendDirectChatInvite,
  BackendMessage,
  BackendMessageAttachment,
  BackendRoom,
  BackendRoomMember,
  BackendUserSummary,
  backend,
  uploadMessageAttachment,
} from "../services/backendApi";
import {
  ChatMessageEvent,
  ChatRoomEvent,
  createChatInboxRealtimeClient,
  createChatRealtimeClient,
} from "../services/chatRealtimeService";

type RealtimeClient = ReturnType<typeof createChatRealtimeClient>;
type InboxRealtimeClient = ReturnType<typeof createChatInboxRealtimeClient>;
const CHAT_UNREAD_COUNT_EVENT = "gymgirl-chat-unread-count";

export function useChatRooms(session: AuthSession | null) {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<BackendRoom[]>([]);
  const [pendingInvites, setPendingInvites] = useState<BackendDirectChatInvite[]>([]);
  const [members, setMembers] = useState<BackendRoomMember[]>([]);
  const [roomMembersByRoomId, setRoomMembersByRoomId] = useState<Record<string, BackendRoomMember[]>>({});
  const [userSummaries, setUserSummaries] = useState<Record<string, BackendUserSummary>>({});
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<BackendMessage[]>([]);
  const [attachmentsByMessageId, setAttachmentsByMessageId] = useState<Record<string, BackendMessageAttachment[]>>({});
  const [loading, setLoading] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const [connected, setConnected] = useState(false);
  const [peerOnlineByUserId, setPeerOnlineByUserId] = useState<Record<string, boolean>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const realtimeRef = useRef<RealtimeClient | null>(null);
  const inboxRealtimeRef = useRef<InboxRealtimeClient | null>(null);
  const refreshConversationSummariesRef = useRef<(() => Promise<void>) | null>(null);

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

  const loadAttachmentsForMessages = useCallback(
    (nextMessages: BackendMessage[]) => {
      if (!session || nextMessages.length === 0) return;
      nextMessages.forEach((message) => {
        void backend.messageAttachments(message.id, session)
          .then((attachments) => {
            if (attachments.length === 0) return;
            setAttachmentsByMessageId((current) => ({
              ...current,
              [message.id]: attachments,
            }));
          })
          .catch(() => {});
      });
    },
    [session],
  );

  const sortRooms = useCallback((nextRooms: BackendRoom[]) => {
    return [...nextRooms].sort((left, right) => {
      const leftTime = left.lastMessageAt ?? left.createdAt ?? "";
      const rightTime = right.lastMessageAt ?? right.createdAt ?? "";
      return rightTime.localeCompare(leftTime);
    });
  }, []);

  const roomTime = useCallback((room: BackendRoom) => {
    return room.lastMessageAt ?? room.createdAt ?? "";
  }, []);

  const dedupeDirectRooms = useCallback(
    (
      nextRooms: BackendRoom[],
      membersByRoomId: Record<string, BackendRoomMember[]>,
      userId: string,
    ) => {
      const byKey = new Map<string, BackendRoom>();
      nextRooms.forEach((room) => {
        const peerId = membersByRoomId[room.id]?.find((member) => member.userId !== userId)?.userId;
        const key = room.type === "DIRECT" && peerId ? `DIRECT:${peerId}` : room.id;
        const current = byKey.get(key);
        if (!current || roomTime(room).localeCompare(roomTime(current)) > 0) {
          byKey.set(key, room);
        }
      });
      return sortRooms(Array.from(byKey.values()));
    },
    [roomTime, sortRooms],
  );

  const applyConversationMessage = useCallback(
    (event: ChatMessageEvent, openedRoomId: string | null) => {
      if (event.type !== "MESSAGE_CREATED" || !event.messageId) return;
      const createdAt = event.createdAt ?? new Date().toISOString();
      setRooms((current) => {
        let matchedRoom = false;
        const nextRooms = current.map((room) => {
          if (room.id !== event.roomId) return room;
          matchedRoom = true;
          const incoming = Boolean(currentUserId && event.userId !== currentUserId);
          const shouldCountUnread = incoming && openedRoomId !== event.roomId;
          return {
            ...room,
            lastMessage: event.content ?? "",
            lastMessageAt: createdAt,
            unreadCount: shouldCountUnread ? (room.unreadCount ?? 0) + 1 : room.unreadCount ?? 0,
          };
        });
        if (!matchedRoom) {
          void refreshConversationSummariesRef.current?.();
        }
        return sortRooms(nextRooms);
      });
    },
    [currentUserId, sortRooms],
  );

  const markSelectedRoomRead = useCallback(
    (roomId: string) => {
      if (!session || !currentUserId) return;
      setRooms((current) =>
        current.map((room) =>
          room.id === roomId ? { ...room, unreadCount: 0 } : room,
        ),
      );
      void backend.markRoomRead(roomId, currentUserId, session).catch(() => {});
    },
    [currentUserId, session],
  );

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
      const visibleRooms = dedupeDirectRooms(nextRooms, nextMembersByRoomId, me.id);
      setRooms(visibleRooms);
      setPendingInvites(nextInvites);
      setRoomMembersByRoomId(nextMembersByRoomId);
      setUserSummaries(Object.fromEntries(summaries.map((summary) => [summary.id, summary])));
      setSelectedRoomId((current) =>
        current && visibleRooms.some((room) => room.id === current) ? current : null,
      );
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Không tải được phòng chat.");
    } finally {
      setLoading(false);
    }
  }, [dedupeDirectRooms, session]);

  const refreshConversationSummaries = useCallback(async () => {
    if (!session || !currentUserId) return;
    try {
      const nextRooms = await backend.rooms(currentUserId, session);
      const roomMembersEntries = await Promise.all(
        nextRooms.map(async (room) => {
          const roomMembers = await backend.roomMembers(room.id, session);
          return [room.id, roomMembers] as const;
        }),
      );
      const nextMembersByRoomId = Object.fromEntries(roomMembersEntries);
      setRoomMembersByRoomId(nextMembersByRoomId);
      setRooms(dedupeDirectRooms(nextRooms, nextMembersByRoomId, currentUserId));
    } catch {
      // Keep the optimistic realtime state if the lightweight refresh fails.
    }
  }, [currentUserId, dedupeDirectRooms, session]);

  useEffect(() => {
    refreshConversationSummariesRef.current = refreshConversationSummaries;
  }, [refreshConversationSummaries]);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    const unreadTotal = rooms.reduce((sum, room) => sum + (room.unreadCount ?? 0), 0);
    DeviceEventEmitter.emit(CHAT_UNREAD_COUNT_EVENT, unreadTotal);
  }, [rooms]);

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
      applyConversationMessage(event, selectedRoomId);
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
              createdAt: event.createdAt ?? new Date().toISOString(),
            },
          ];
        }
        return current;
      });
      if (event.type === "MESSAGE_CREATED" && event.userId !== currentUserId) {
        markSelectedRoomRead(selectedRoomId);
      }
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
        loadAttachmentsForMessages(nextMessages);
        markSelectedRoomRead(selectedRoomId!);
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
          onAttachment: (event) => {
            if (!event.messageId || !session) return;
            void backend.messageAttachments(event.messageId, session)
              .then((attachments) => {
                setAttachmentsByMessageId((current) => ({
                  ...current,
                  [event.messageId!]: attachments,
                }));
              })
              .catch(() => {});
          },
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
  }, [applyConversationMessage, currentUserId, loadAttachmentsForMessages, markSelectedRoomRead, mergeMessages, selectedRoomId, session]);

  useEffect(() => {
    inboxRealtimeRef.current?.disconnect();
    inboxRealtimeRef.current = null;

    if (!session || !currentUserId || selectedRoomId) return;

    const realtime = createChatInboxRealtimeClient(currentUserId, session, {
      onMessage: (event) => {
        applyConversationMessage(event, null);
        void refreshConversationSummaries();
      },
      onStatusChange: setConnected,
      onError: setStatusMessage,
    });
    inboxRealtimeRef.current = realtime;
    realtime.connect();

    return () => {
      inboxRealtimeRef.current?.disconnect();
      inboxRealtimeRef.current = null;
    };
  }, [applyConversationMessage, currentUserId, refreshConversationSummaries, selectedRoomId, session]);

  useEffect(() => {
    if (!session || !currentUserId || selectedRoomId) return;

    const intervalId = setInterval(() => {
      void refreshConversationSummaries();
    }, connected ? 3000 : 1500);

    return () => clearInterval(intervalId);
  }, [connected, currentUserId, refreshConversationSummaries, selectedRoomId, session]);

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
        applyConversationMessage({
          type: "MESSAGE_CREATED",
          roomId: saved.roomId,
          messageId: saved.id,
          userId: saved.senderId,
          content: saved.content,
          createdAt: saved.createdAt ?? undefined,
        }, selectedRoomId);
        setStatusMessage(null);
        return true;
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : "Không gửi được tin nhắn.");
        return false;
      }
    },
    [applyConversationMessage, currentUserId, selectedRoomId, session],
  );

  const sendAttachment = useCallback(
    async (file: { uri: string; name: string; type?: string | null }, kind: "image" | "file") => {
      if (!currentUserId || !session || !selectedRoomId || !file.uri) return false;
      try {
        const saved = await backend.sendMessage(
          selectedRoomId,
          currentUserId,
          kind === "image" ? "Đã gửi hình ảnh" : `Đã gửi tệp đính kèm: ${file.name}`,
          session,
        );
        const attachment = await uploadMessageAttachment(
          saved.id,
          file,
          session,
        );
        setMessages((current) => {
          if (current.some((item) => item.id === saved.id)) return current;
          return [...current, saved];
        });
        setAttachmentsByMessageId((current) => ({
          ...current,
          [saved.id]: [attachment],
        }));
        applyConversationMessage({
          type: "MESSAGE_CREATED",
          roomId: saved.roomId,
          messageId: saved.id,
          userId: saved.senderId,
          content: saved.content,
          createdAt: saved.createdAt ?? undefined,
        }, selectedRoomId);
        setStatusMessage(null);
        return true;
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : "Không gửi được attachment.");
        return false;
      }
    },
    [applyConversationMessage, currentUserId, selectedRoomId, session],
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
          return exists ? current : sortRooms([accepted.room, ...current]);
        });
        setUserSummaries((current) => ({
          ...current,
          [accepted.invite.inviter.id]: accepted.invite.inviter,
          [accepted.invite.invitedUser.id]: accepted.invite.invitedUser,
        }));
        setSelectedRoomId(accepted.room.id);
        void loadRooms();
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : "Không chấp nhận được lời mời.");
      } finally {
        setStartingChat(false);
      }
    },
    [loadRooms, session, sortRooms],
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
    attachmentsByMessageId,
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
    sendAttachment,
    sendMessage,
    setSelectedRoomId: (roomId: string | null) => {
      setSelectedRoomId(roomId);
      if (roomId) markSelectedRoomRead(roomId);
    },
    startDirectChatByPhone,
    startingChat,
    statusMessage,
    userSummaries,
    rejectInvite,
  };
}
