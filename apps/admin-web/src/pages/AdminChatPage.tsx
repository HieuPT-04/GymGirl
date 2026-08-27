import { MessageCircle, RefreshCw, Send } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { SearchInput } from '../components/ui/FormField';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import { apiErrorMessage, backend, type BackendMessage, type BackendRoom, type BackendRoomMember, type BackendUserSummary } from '../services/api';
import { createAdminInboxRealtimeClient, createAdminRoomRealtimeClient, type ChatMessageEvent } from '../services/chatRealtime';

const ADMIN_CHAT_UNREAD_EVENT = 'women-gym-admin-chat-unread-count';
const MESSAGE_PAGE_SIZE = 30;

function formatTime(value?: string | null) {
  if (!value) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function initials(name: string) {
  return name.trim().split(/\s+/).map((part) => part[0]).slice(-2).join('').toUpperCase() || 'WG';
}

function sortRooms(rooms: BackendRoom[]) {
  return [...rooms].sort((left, right) => {
    const leftTime = left.lastMessageAt ?? left.createdAt ?? '';
    const rightTime = right.lastMessageAt ?? right.createdAt ?? '';
    return rightTime.localeCompare(leftTime);
  });
}

function roomTime(room: BackendRoom) {
  return room.lastMessageAt ?? room.createdAt ?? '';
}

function dedupeDirectRooms(
  rooms: BackendRoom[],
  membersByRoomId: Record<string, BackendRoomMember[]>,
  meId: string,
) {
  const byKey = new Map<string, BackendRoom>();
  rooms.forEach((room) => {
    const peerId = membersByRoomId[room.id]?.find((member) => member.userId !== meId)?.userId;
    const key = room.type === 'DIRECT' && peerId ? `DIRECT:${peerId}` : room.id;
    const current = byKey.get(key);
    if (!current || roomTime(room).localeCompare(roomTime(current)) > 0) {
      byKey.set(key, room);
    }
  });
  return sortRooms([...byKey.values()]);
}

function orderMessagesAsc(messages: BackendMessage[]) {
  return [...messages].sort((left, right) => {
    const byTime = (left.createdAt ?? '').localeCompare(right.createdAt ?? '');
    return byTime !== 0 ? byTime : left.id.localeCompare(right.id);
  });
}

function usePaginatedMessages(roomId: string | null, userId: string) {
  const [messages, setMessages] = useState<BackendMessage[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const nextPageRef = useRef(1);
  const requestKeyRef = useRef(0);
  const loadingOlderRef = useRef(false);
  const hasMoreRef = useRef(true);

  useEffect(() => {
    loadingOlderRef.current = loadingOlder;
  }, [loadingOlder]);

  useEffect(() => {
    hasMoreRef.current = hasMore;
  }, [hasMore]);

  useEffect(() => {
    const requestKey = requestKeyRef.current + 1;
    requestKeyRef.current = requestKey;
    nextPageRef.current = 1;
    setMessages([]);
    setHasMore(true);
    setLoadingOlder(false);

    if (!roomId || !userId) {
      setLoadingInitial(false);
      return;
    }

    setLoadingInitial(true);
    void backend.messagesPage(roomId, userId, 0, MESSAGE_PAGE_SIZE)
      .then((page) => {
        if (requestKeyRef.current !== requestKey) return;
        setMessages(orderMessagesAsc(page.content));
        setHasMore(!page.last);
        nextPageRef.current = 1;
      })
      .catch((error) => {
        if (requestKeyRef.current === requestKey) toast.error(apiErrorMessage(error));
      })
      .finally(() => {
        if (requestKeyRef.current === requestKey) setLoadingInitial(false);
      });
  }, [roomId, userId]);

  const loadOlder = useCallback(async () => {
    if (!roomId || !userId || loadingOlderRef.current || !hasMoreRef.current) return false;
    const requestKey = requestKeyRef.current;
    const pageToLoad = Number.isFinite(nextPageRef.current) ? nextPageRef.current : 1;
    loadingOlderRef.current = true;
    setLoadingOlder(true);
    try {
      const page = await backend.messagesPage(roomId, userId, pageToLoad, MESSAGE_PAGE_SIZE);
      if (requestKeyRef.current !== requestKey) return false;
      const older = orderMessagesAsc(page.content);
      setMessages((current) => {
        const byId = new Map(current.map((message) => [message.id, message]));
        older.forEach((message) => byId.set(message.id, message));
        return orderMessagesAsc([...byId.values()]);
      });
      setHasMore(!page.last);
      nextPageRef.current = pageToLoad + 1;
      return older.length > 0;
    } catch (error) {
      if (requestKeyRef.current === requestKey) toast.error(apiErrorMessage(error));
      return false;
    } finally {
      if (requestKeyRef.current === requestKey) {
        loadingOlderRef.current = false;
        setLoadingOlder(false);
      }
    }
  }, [roomId, userId]);

  const appendMessage = useCallback((message: BackendMessage) => {
    setMessages((current) => {
      const byId = new Map(current.map((item) => [item.id, item]));
      byId.set(message.id, message);
      return orderMessagesAsc([...byId.values()]);
    });
  }, []);

  return {
    appendMessage,
    hasMore,
    loadOlder,
    loadingInitial,
    loadingOlder,
    messages,
  };
}

function MessageList({
  hasMore,
  listEndRef,
  loadingInitial,
  loadingOlder,
  messages,
  meId,
  onReachTop,
  onScrollBottom,
  roomId,
  scrollContainerRef,
}: {
  hasMore: boolean;
  listEndRef: RefObject<HTMLDivElement | null>;
  loadingInitial: boolean;
  loadingOlder: boolean;
  messages: BackendMessage[];
  meId: string;
  onReachTop: () => Promise<boolean>;
  onScrollBottom: () => void;
  roomId: string;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
}) {
  const preservingRef = useRef(false);
  const lastInitialScrollRoomRef = useRef<string | null>(null);

  useEffect(() => {
    if (!loadingInitial && messages.length > 0 && lastInitialScrollRoomRef.current !== roomId) {
      lastInitialScrollRoomRef.current = roomId;
      requestAnimationFrame(() => {
        listEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
      });
    }
  }, [listEndRef, loadingInitial, messages.length, roomId]);

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom < 50) onScrollBottom();

    if (container.scrollTop > 100 || loadingOlder || !hasMore || preservingRef.current) return;

    const previousScrollHeight = container.scrollHeight;
    const previousScrollTop = container.scrollTop;
    preservingRef.current = true;
    void onReachTop().then((loaded) => {
      requestAnimationFrame(() => {
        const nextContainer = scrollContainerRef.current;
        if (nextContainer && loaded) {
          nextContainer.scrollTop = nextContainer.scrollHeight - previousScrollHeight + previousScrollTop;
        }
        preservingRef.current = false;
      });
    });
  };

  return (
    <div
      className="flex-1 overflow-x-hidden overflow-y-auto space-y-3 p-5"
      ref={scrollContainerRef}
      onScroll={handleScroll}
    >
      {loadingOlder ? <p className="text-center text-[11px] font-semibold text-[#8b7e83]">Đang tải tin nhắn cũ...</p> : null}
      {!hasMore && !loadingInitial ? <p className="text-center text-[11px] font-semibold text-[#b09fa6]">— Bắt đầu cuộc trò chuyện —</p> : null}
      {loadingInitial ? <p className="p-5 text-center text-sm font-semibold text-[#817479]">Đang tải tin nhắn...</p> : null}
      {!loadingInitial && messages.map((message) => {
        const mine = message.senderId === meId;
        return <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`} key={message.id}>
          <div className={`max-w-[76%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${mine ? 'bg-brand-500 text-white' : 'border border-[#eadfd9] bg-white text-[#2d2025]'}`}>
            <p className="whitespace-pre-wrap break-words leading-6">{message.content}</p>
            <small className={`mt-1 block text-[10px] ${mine ? 'text-white/70' : 'text-[#9a8d92]'}`}>{formatTime(message.createdAt)}</small>
          </div>
        </div>;
      })}
      <div ref={listEndRef} />
    </div>
  );
}

export function AdminChatPage() {
  const [meId, setMeId] = useState('');
  const [rooms, setRooms] = useState<BackendRoom[]>([]);
  const [membersByRoomId, setMembersByRoomId] = useState<Record<string, BackendRoomMember[]>>({});
  const [usersById, setUsersById] = useState<Record<string, BackendUserSummary>>({});
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [showNewMsgButton, setShowNewMsgButton] = useState(false);
  const {
    appendMessage,
    hasMore,
    loadOlder,
    loadingInitial,
    loadingOlder,
    messages,
  } = usePaginatedMessages(selectedRoomId, meId);

  const selectedRoom = rooms.find((room) => room.id === selectedRoomId) ?? null;
  const selectedPeer = useMemo(() => {
    if (!selectedRoomId || !meId) return null;
    const peerId = membersByRoomId[selectedRoomId]?.find((member) => member.userId !== meId)?.userId;
    return peerId ? usersById[peerId] ?? null : null;
  }, [membersByRoomId, meId, selectedRoomId, usersById]);
  const filteredRooms = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('vi');
    if (!keyword) return rooms;
    return rooms.filter((room) => {
      const peerId = membersByRoomId[room.id]?.find((member) => member.userId !== meId)?.userId;
      const peer = peerId ? usersById[peerId] : null;
      const haystack = `${room.name ?? ''} ${peer?.displayName ?? ''} ${peer?.phone ?? ''}`.toLocaleLowerCase('vi');
      return haystack.includes(keyword);
    });
  }, [membersByRoomId, meId, rooms, search, usersById]);

  const scrollToBottom = (behavior: 'smooth' | 'auto' = 'smooth') => {
    listEndRef.current?.scrollIntoView({ behavior, block: 'end' });
    setShowNewMsgButton(false);
  };

  const applyMessageEvent = (event: ChatMessageEvent, openedRoomId: string | null) => {
    if (event.type !== 'MESSAGE_CREATED' || !event.messageId) return;
    const createdAt = event.createdAt ?? new Date().toISOString();
    let matchedRoom = false;
    setRooms((items) => sortRooms(items.map((room) => {
      if (room.id !== event.roomId) return room;
      matchedRoom = true;
      const incoming = event.userId && event.userId !== meId;
      return {
        ...room,
        lastMessage: event.content ?? '',
        lastMessageAt: createdAt,
        unreadCount: incoming && openedRoomId !== event.roomId ? (room.unreadCount ?? 0) + 1 : room.unreadCount ?? 0,
      };
    })));
    if (!matchedRoom) {
      void loadRooms();
    }
    if (openedRoomId === event.roomId) {
      // Check if we are near bottom before merging the new message
      let shouldAutoScroll = true;
      if (scrollContainerRef.current) {
        const { scrollHeight, scrollTop, clientHeight } = scrollContainerRef.current;
        const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
        shouldAutoScroll = distanceFromBottom < 120 || event.userId === meId;
      }
      
      appendMessage({
        id: event.messageId,
        roomId: event.roomId,
        senderId: event.userId ?? '',
        content: event.content ?? '',
        createdAt,
      });

      if (shouldAutoScroll) {
        setTimeout(() => scrollToBottom(), 50);
      } else {
        setShowNewMsgButton(true);
      }

      if (meId) void backend.markRoomRead(event.roomId, meId).catch(() => undefined);
    }
  };

  const loadRooms = async () => {
    setLoading(true);
    try {
      const me = await backend.me();
      setMeId(me.id);
      await backend.ensureAdminChatRooms();
      const nextRooms = await backend.rooms(me.id);
      const memberEntries = await Promise.all(nextRooms.map(async (room) => [room.id, await backend.roomMembers(room.id)] as const));
      const nextMembersByRoomId = Object.fromEntries(memberEntries);
      const userIds = [...new Set(memberEntries.flatMap(([, members]) => members.map((member) => member.userId)))];
      const summaries = await backend.userSummaries(userIds);
      setUsersById(Object.fromEntries(summaries.map((user) => [user.id, user])));
      setMembersByRoomId(nextMembersByRoomId);
      const visibleRooms = dedupeDirectRooms(nextRooms, nextMembersByRoomId, me.id);
      const roomsWithPreviews = await Promise.all(visibleRooms.map(async (room) => {
        if (room.lastMessage) return room;
        const latestPage = await backend.messagesPage(room.id, me.id, 0, 1);
        const latest = latestPage.content[0];
        return latest ? {
          ...room,
          lastMessage: latest.content,
          lastMessageAt: latest.createdAt ?? room.lastMessageAt,
        } : room;
      }));
      const nextVisibleRooms = sortRooms(roomsWithPreviews);
      setRooms(nextVisibleRooms);
      setSelectedRoomId((current) => current && nextVisibleRooms.some((room) => room.id === current) ? current : nextVisibleRooms[0]?.id ?? null);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRooms();
  }, []);

  useEffect(() => {
    const unreadTotal = rooms.reduce((sum, room) => sum + (room.unreadCount ?? 0), 0);
    window.dispatchEvent(new CustomEvent(ADMIN_CHAT_UNREAD_EVENT, { detail: unreadTotal }));
  }, [rooms]);

  useEffect(() => {
    if (!meId) return;
    const realtime = createAdminInboxRealtimeClient(meId, {
      onMessage: (event) => applyMessageEvent(event, selectedRoomId),
      onStatusChange: setConnected,
      onError: toast.error,
    });
    realtime.connect();
    return realtime.disconnect;
  }, [meId, selectedRoomId]);

  useEffect(() => {
    if (!selectedRoomId || !meId) {
      setShowNewMsgButton(false);
      return;
    }
    let disposed = false;
    void backend.markRoomRead(selectedRoomId, meId).then(() => {
      if (disposed) return;
      setRooms((items) => items.map((room) => room.id === selectedRoomId ? { ...room, unreadCount: 0 } : room));
      setTimeout(() => scrollToBottom('auto'), 50);
    }).catch((error) => toast.error(apiErrorMessage(error)));
    
    const realtime = createAdminRoomRealtimeClient(selectedRoomId, {
      onMessage: (event) => applyMessageEvent(event, selectedRoomId),
      onStatusChange: setConnected,
      onError: toast.error,
    });
    realtime.connect();
    return () => {
      disposed = true;
      realtime.disconnect();
    };
  }, [meId, selectedRoomId]);

  const send = async () => {
    if (!selectedRoomId || !meId || !draft.trim() || sending) return;
    const content = draft.trim();
    setDraft('');
    setSending(true);
    setTimeout(() => scrollToBottom(), 50);
    try {
      const saved = await backend.sendMessage(selectedRoomId, meId, content);
      appendMessage(saved);
      setRooms((items) => sortRooms(items.map((room) => room.id === selectedRoomId ? {
        ...room,
        lastMessage: saved.content,
        lastMessageAt: saved.createdAt ?? new Date().toISOString(),
      } : room)));
    } catch (error) {
      setDraft(content);
      toast.error(apiErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  return <div className="h-[calc(100vh-100px)] flex flex-col space-y-6 overflow-hidden">
    <div className="shrink-0">
      <PageHeader
        eyebrow="CHAT HỖ TRỢ"
        title="Tin nhắn khách hàng"
        description="Theo dõi và trả lời các hội thoại realtime giữa người dùng và Admin."
        actions={<Button variant="secondary" disabled={loading} onClick={() => void loadRooms()}><RefreshCw size={15} /> Tải lại</Button>}
      />
    </div>
    
    <Surface className="flex min-h-0 flex-1 overflow-hidden lg:flex-row">
      {/* Sidebar */}
      <aside className="flex min-h-0 flex-col border-b lg:w-[360px] lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="shrink-0">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <div><h3 className="font-extrabold">Hội thoại</h3><p className="mt-1 text-[11px] text-[#8b7e83]">{connected ? 'Live realtime' : 'Đang kết nối realtime...'}</p></div>
            <span className={`size-2.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-[#c8babf]'}`} />
          </div>
          <div className="border-b px-4 py-3">
            <SearchInput value={search} onChange={(event) => setSearch(event.target.value)} onClear={() => setSearch('')} placeholder="Tìm tên hoặc số điện thoại..." />
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          {loading ? <p className="p-5 text-sm font-semibold text-[#817479]">Đang tải hội thoại...</p> : null}
          {!loading && !rooms.length ? <EmptyState title="Chưa có hội thoại" description="Khi tạo account mới, hệ thống sẽ tự tạo direct room với Admin." /> : null}
          {!loading && rooms.length > 0 && !filteredRooms.length ? <EmptyState title="Không tìm thấy hội thoại" description="Thử tìm bằng tên hoặc số điện thoại khác." /> : null}
          {filteredRooms.map((room) => {
            const peerId = membersByRoomId[room.id]?.find((member) => member.userId !== meId)?.userId;
            const peer = peerId ? usersById[peerId] : null;
            const title = room.name ?? peer?.displayName ?? 'Người dùng';
            const unread = room.unreadCount ?? 0;
            return <button className={`flex w-full gap-3 border-b px-5 py-4 text-left transition hover:bg-brand-50/35 ${selectedRoomId === room.id ? 'bg-brand-50/55' : ''}`} key={room.id} onClick={() => setSelectedRoomId(room.id)} type="button">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-100 font-extrabold text-brand-500">{initials(title)}</span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-[13px] ${unread ? 'font-black' : 'font-bold'}`}>{title}</span>
                <span className={`mt-1 block truncate text-[11px] ${unread ? 'font-bold text-[#3d3035]' : 'text-[#817479]'}`}>{room.lastMessage || peer?.phone || 'Chưa có tin nhắn'}</span>
              </span>
              <span className="shrink-0 text-right">
                <small className="block text-[10px] text-[#9a8d92]">{formatTime(room.lastMessageAt)}</small>
                {unread ? <strong className="mt-2 inline-grid min-w-5 place-items-center rounded-full bg-brand-500 px-1.5 py-0.5 text-[10px] text-white">{unread > 99 ? '99+' : unread}</strong> : null}
              </span>
            </button>;
          })}
        </div>
      </aside>
      
      {/* Main Chat Area */}
      <section className="relative flex min-h-0 flex-1 flex-col bg-[#fbf8f6]">
        {selectedRoom ? <>
          <header className="flex shrink-0 items-center gap-3 border-b bg-white px-5 py-4">
            <span className="grid size-11 place-items-center rounded-2xl bg-brand-100 font-extrabold text-brand-500">{initials(selectedPeer?.displayName ?? 'WG')}</span>
            <div className="min-w-0"><strong className="block truncate">{selectedPeer?.displayName ?? selectedRoom.name ?? 'Hội thoại'}</strong><small className="text-[#8b7e83]">{selectedPeer?.phone ?? selectedRoom.type}</small></div>
          </header>
          
          <MessageList
            hasMore={hasMore}
            listEndRef={listEndRef}
            loadingInitial={loadingInitial}
            loadingOlder={loadingOlder}
            messages={messages}
            meId={meId}
            onReachTop={loadOlder}
            onScrollBottom={() => setShowNewMsgButton(false)}
            roomId={selectedRoom.id}
            scrollContainerRef={scrollContainerRef}
          />
          
          {/* Floating new message button */}
          {showNewMsgButton && (
            <div className="absolute bottom-24 left-1/2 -translate-x-1/2">
              <button 
                onClick={() => scrollToBottom()}
                className="rounded-full bg-brand-500 px-4 py-1.5 text-xs font-bold text-white shadow-lg transition hover:bg-brand-600"
              >
                ↓ Có tin nhắn mới
              </button>
            </div>
          )}

          <div className="shrink-0 border-t bg-white p-4 flex gap-2">
            <textarea
              className="min-h-11 flex-1 resize-none rounded-2xl border border-[#ddd2cd] px-4 py-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/8"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }}
              placeholder="Nhập tin nhắn..."
              value={draft}
            />
            <Button className="h-11 self-end" disabled={!draft.trim()} loading={sending} loadingText="Đang gửi…" onClick={() => void send()}><Send size={16} /> Gửi</Button>
          </div>
        </> : <div className="grid flex-1 place-items-center bg-white p-8 text-center"><div><MessageCircle className="mx-auto text-brand-500" size={40} /><h3 className="mt-3 text-lg font-extrabold">Chọn một hội thoại</h3><p className="mt-2 text-sm text-[#817479]">Admin có thể trả lời trực tiếp tin nhắn realtime từ khách/PT.</p></div></div>}
      </section>
    </Surface>
  </div>;
}
