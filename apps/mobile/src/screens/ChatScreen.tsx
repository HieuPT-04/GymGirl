import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  AuthSession,
  BackendMessage,
  BackendMessageAttachment,
  BackendRoom,
  BackendRoomMember,
  BackendUserSummary,
  backendApiUrl,
  backend,
} from "../services/backendApi";
import { useChatRooms } from "../hooks/useChatRooms";
import { colors, fonts, radii, shadow } from "../theme";

// ─── Avatar helpers ─────────────────────────────────────────────────────────

function getInitials(name?: string | null): string {
  const safeName = name?.trim() || "?";
  const parts = safeName.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function avatarColor(seed?: string | null): string {
  if (seed?.trim().toLocaleLowerCase("vi") === "admin") return "#5E72AA";
  const palette = ["#B91F55", "#EE725F", "#38755B", "#5E72AA", "#A85CB0", "#C08B1E"];
  const safeSeed = seed?.trim() || "?";
  let hash = 0;
  for (let i = 0; i < safeSeed.length; i++) {
    hash = safeSeed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return palette[Math.abs(hash) % palette.length];
}

function Avatar({ name, avatarUrl, size = 48 }: { name?: string | null; avatarUrl?: string | null; size?: number }) {
  const bg = avatarColor(name);
  const initials = getInitials(name);
  if (avatarUrl) {
    return (
      <Image
        source={{ uri: avatarUrl }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  return (
    <View
      style={[
        avatarStyles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
      ]}
    >
      <Text style={[avatarStyles.text, { fontSize: size * 0.35 }]}>{initials}</Text>
    </View>
  );
}

function formatConversationTime(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function resolveAttachmentUrl(url: string) {
  return url.startsWith("http") || url.startsWith("file:")
    ? url
    : `${backendApiUrl}${url}`;
}

function resolveUserDisplayName(user?: BackendUserSummary | null) {
  if (!user) return "";
  if (user.roles?.some((role) => role.toUpperCase().includes("ADMIN"))) return "Admin";
  return user.displayName || user.phone;
}

function isPhoneLike(value?: string | null) {
  return Boolean(value?.trim().replace(/[\s().-]/g, "").match(/^\+?\d{8,}$/));
}

function resolveAvatarName(value?: string | null) {
  const safeValue = value?.trim();
  if (!safeValue || isPhoneLike(safeValue)) return "U";
  return safeValue;
}

function isImageAttachment(attachment: BackendMessageAttachment) {
  const contentType = attachment.contentType ?? "";
  const fileName = attachment.fileName ?? attachment.url;
  return contentType.startsWith("image/") || /\.(png|jpe?g|gif|webp|heic)$/i.test(fileName);
}

const avatarStyles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center" },
  text: { color: "#fff", fontFamily: fonts.bold, letterSpacing: 0.5 },
});

function showMissingPickerModule() {
  Alert.alert(
    "Cần rebuild app",
    "Tính năng chọn ảnh/file cần native module mới. Vui lòng rebuild app rồi mở lại.",
  );
}

// ─── Search result card (avatar + tap to open chat) ──────────────────────────

function FoundUserCard({
  user,
  onPress,
  loading,
}: {
  user: BackendUserSummary;
  onPress: () => void;
  loading: boolean;
}) {
  const slideY = useRef(new Animated.Value(16)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideY, { toValue: 0, duration: 260, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 260, useNativeDriver: true }),
    ]).start();
  }, []);

  const displayName = resolveUserDisplayName(user);

  return (
    <Animated.View style={{ transform: [{ translateY: slideY }], opacity }}>
      <Text style={styles.sectionLabel}>KẾT QUẢ TÌM KIẾM</Text>
      <Pressable
        onPress={onPress}
        disabled={loading}
        style={({ pressed }) => [styles.foundCard, pressed && styles.foundCardPressed]}
      >
        <View style={styles.foundAvatarWrap}>
          <Avatar name={resolveAvatarName(displayName)} avatarUrl={user.avatarUrl} size={64} />
          {loading ? (
            <View style={styles.foundAvatarOverlay}>
              <ActivityIndicator size="small" color={colors.white} />
            </View>
          ) : null}
        </View>
        <Text style={styles.foundName}>{displayName}</Text>
        <Text style={styles.foundPhone}>{user.phone}</Text>
        <View style={styles.foundBadge}>
          <Text style={styles.foundBadgeText}>Mời chat</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// ─── Conversation list row ────────────────────────────────────────────────────

function ConvRow({
  title,
  subtitle,
  avatarUrl,
  online,
  lastMsg,
  lastMessageAt,
  unreadCount = 0,
  onPress,
  active,
}: {
  title: string;
  subtitle: string;
  avatarUrl?: string | null;
  online: boolean;
  lastMsg?: string;
  lastMessageAt?: string | null;
  unreadCount?: number;
  onPress: () => void;
  active: boolean;
}) {
  const unread = unreadCount > 0;
  const preview = lastMsg?.trim() || subtitle;
  const timeText = formatConversationTime(lastMessageAt);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.convRow, pressed && styles.convRowPressed]}
    >
      <View style={styles.avatarPresenceWrap}>
        <Avatar name={resolveAvatarName(title)} avatarUrl={avatarUrl} size={52} />
        {online ? <View style={styles.onlineBadge} /> : null}
      </View>
      <View style={styles.convInfo}>
        <Text style={[styles.convName, unread && styles.convNameUnread]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.convPreview, unread && styles.convPreviewUnread]} numberOfLines={1}>
          {timeText ? `${preview} · ${timeText}` : preview}
        </Text>
      </View>
      {unread ? (
        <View style={styles.unreadRight}>
          <Text style={styles.unreadBadge}>{unreadCount > 99 ? "99+" : unreadCount}</Text>
          <View style={styles.unreadDot} />
        </View>
      ) : active ? (
        <View style={styles.activeDot} />
      ) : null}
    </Pressable>
  );
}

// ─── Chat panel (messages + composer) ────────────────────────────────────────

function ChatPanel({
  currentUserId,
  messages,
  attachmentsByMessageId,
  members,
  connected,
  peerOnline,
  userSummaries,
  loading,
  selectedRoom,
  roomTitle,
  roomSubtitle,
  roomAvatarUrl,
  draft,
  setDraft,
  sending,
  onSend,
  onSendAttachment,
  onBack,
}: {
  currentUserId: string | null;
  messages: BackendMessage[];
  attachmentsByMessageId: Record<string, BackendMessageAttachment[]>;
  members: BackendRoomMember[];
  connected: boolean;
  peerOnline: boolean;
  userSummaries: Record<string, BackendUserSummary>;
  loading: boolean;
  selectedRoom: BackendRoom | null;
  roomTitle: string;
  roomSubtitle: string;
  roomAvatarUrl?: string | null;
  draft: string;
  setDraft: (v: string) => void;
  sending: boolean;
  onSend: () => void;
  onSendAttachment: (
    file: { uri: string; name: string; type?: string | null },
    kind: "image" | "file",
  ) => Promise<boolean>;
  onBack: () => void;
}) {
  const flatRef = useRef<FlatList>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [sendingAttachment, setSendingAttachment] = useState(false);
  const emojiGroups = [
    ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😍", "😘", "😎"],
    ["🥰", "😋", "😜", "🤔", "😮", "😢", "😭", "😡", "😴", "🤯", "🥳", "🙏"],
    ["👍", "👎", "👏", "🙌", "💪", "🤝", "✌️", "👌", "👋", "🤙", "🫶", "❤️"],
    ["🔥", "✨", "⭐", "💯", "🎉", "🎁", "🌹", "🍀", "☕", "🍰", "🏋️", "✅"],
  ];

  const pickImage = async () => {
    if (sendingAttachment) return;
    let ImagePicker: {
      requestMediaLibraryPermissionsAsync: () => Promise<{ granted: boolean }>;
      launchImageLibraryAsync: (options: {
        mediaTypes: string[];
        quality: number;
      }) => Promise<{
        canceled: boolean;
        assets: Array<{ uri: string; fileName?: string | null; mimeType?: string | null }>;
      }>;
    };
    try {
      ImagePicker = require("expo-image-picker");
    } catch {
      showMissingPickerModule();
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.9,
    });
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    setSendingAttachment(true);
    await onSendAttachment(
      {
        uri: asset.uri,
        name: asset.fileName ?? `image-${Date.now()}.jpg`,
        type: asset.mimeType ?? "image/jpeg",
      },
      "image",
    );
    setSendingAttachment(false);
  };

  const pickFile = async () => {
    if (sendingAttachment) return;
    let DocumentPicker: {
      getDocumentAsync: (options: {
        copyToCacheDirectory: boolean;
        multiple: boolean;
      }) => Promise<{
        canceled: boolean;
        assets: Array<{ uri: string; name: string; mimeType?: string | null }>;
      }>;
    };
    try {
      DocumentPicker = require("expo-document-picker");
    } catch {
      showMissingPickerModule();
      return;
    }
    const result = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    setSendingAttachment(true);
    await onSendAttachment(
      {
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType,
      },
      "file",
    );
    setSendingAttachment(false);
  };

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 60);
    }
  }, [messages.length]);

  return (
    <KeyboardAvoidingView
      style={styles.chatPanelWrap}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      {/* Chat header */}
      <View style={styles.chatHeader}>
        <Pressable onPress={onBack} style={styles.backBtn} hitSlop={12}>
          <Text style={styles.backBtnText}>‹</Text>
        </Pressable>
        <Avatar name={resolveAvatarName(roomTitle)} avatarUrl={roomAvatarUrl} size={36} />
        <View style={styles.chatHeaderInfo}>
          <Text style={styles.chatHeaderName} numberOfLines={1}>
            {roomTitle}
          </Text>
          <Text style={styles.chatHeaderPhone} numberOfLines={1}>
            {roomSubtitle}
          </Text>
          <View style={styles.chatStatusRow}>
            <View style={[styles.chatDot, peerOnline && styles.chatDotLive]} />
            <Text style={styles.chatStatusText}>{peerOnline ? "Đang hoạt động" : "Offline"}</Text>
          </View>
        </View>
      </View>

      {/* Messages */}
      {loading ? (
        <View style={styles.msgLoader}>
          <ActivityIndicator color={colors.berry} />
        </View>
      ) : (
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={(item) => item.id}
          style={styles.msgListWrap}
          contentContainerStyle={styles.msgList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: true })}
          onLayout={() => flatRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const mine = item.senderId === currentUserId;
            const attachments = attachmentsByMessageId[item.id] ?? [];
            const sender = userSummaries[item.senderId];
            const senderName = selectedRoom?.type === "DIRECT"
              ? roomTitle
              : sender
                ? resolveUserDisplayName(sender)
                : "U";
            const senderAvatarUrl = selectedRoom?.type === "DIRECT"
              ? roomAvatarUrl
              : sender?.avatarUrl;
            return (
              <View style={[styles.msgRow, mine && styles.msgRowMine]}>
                {!mine && (
                  <Avatar name={resolveAvatarName(senderName)} avatarUrl={senderAvatarUrl} size={28} />
                )}
                <View style={[styles.bubble, mine && styles.bubbleMine]}>
                  {attachments.map((attachment) =>
                    isImageAttachment(attachment) ? (
                      <Image
                        key={attachment.id}
                        source={{ uri: resolveAttachmentUrl(attachment.url) }}
                        style={styles.messageImage}
                      />
                    ) : (
                      <View key={attachment.id} style={styles.fileAttachment}>
                        <Text style={[styles.fileAttachmentIcon, mine && styles.fileAttachmentIconMine]}>
                          📎
                        </Text>
                        <Text
                          style={[styles.fileAttachmentText, mine && styles.bubbleTextMine]}
                          numberOfLines={2}
                        >
                          {attachment.fileName ?? "Attachment"}
                        </Text>
                      </View>
                    ),
                  )}
                  {item.content ? (
                    <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>
                      {item.content}
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyMsgs}>
              <Text style={styles.emptyMsgsText}>Chưa có tin nhắn</Text>
              <Text style={styles.emptyMsgsSub}>Gửi tin đầu tiên 👋</Text>
            </View>
          }
        />
      )}

      {/* Composer */}
      <View style={styles.composer}>
        <Pressable
          onPress={() => {
            setEmojiOpen((current) => !current);
          }}
          style={styles.composerIconBtn}
          hitSlop={8}
        >
          <Text style={styles.composerIconText}>☺</Text>
        </Pressable>
        <Pressable
          onPress={() => void pickImage()}
          disabled={sendingAttachment}
          style={[styles.composerIconBtn, sendingAttachment && styles.sendBtnDisabled]}
          hitSlop={8}
        >
          <Text style={styles.composerIconText}>▧</Text>
        </Pressable>
        <Pressable
          onPress={() => void pickFile()}
          disabled={sendingAttachment}
          style={[styles.composerIconBtn, sendingAttachment && styles.sendBtnDisabled]}
          hitSlop={8}
        >
          <Text style={styles.composerIconText}>＋</Text>
        </Pressable>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Nhập tin nhắn..."
          placeholderTextColor={colors.muted}
          style={styles.composerInput}
          multiline
          returnKeyType="send"
          onFocus={() => setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 80)}
          onSubmitEditing={() => { if (!sending) void onSend(); }}
        />
        <Pressable
          onPress={() => void onSend()}
          disabled={!draft.trim() || sending}
          style={[
            styles.sendBtn,
            (!draft.trim() || sending) && styles.sendBtnDisabled,
          ]}
        >
          <Text style={styles.sendBtnText}>{sending ? '…' : '↑'}</Text>
        </Pressable>
      </View>
      {emojiOpen ? (
        <ScrollView
          horizontal={false}
          style={styles.emojiTray}
          contentContainerStyle={styles.emojiTrayContent}
          keyboardShouldPersistTaps="handled"
        >
          {emojiGroups.flat().map((emoji, index) => (
            <Pressable
              key={`${emoji}-${index}`}
              onPress={() => setDraft(`${draft}${emoji}`)}
              style={styles.emojiBtn}
            >
              <Text style={styles.emojiText}>{emoji}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </KeyboardAvoidingView>
  );
}

// ─── Main ChatScreen ──────────────────────────────────────────────────────────

export function ChatScreen({
  session,
  onClose,
}: {
  session: AuthSession | null;
  onClose?: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [phoneQuery, setPhoneQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [foundUser, setFoundUser] = useState<BackendUserSummary | null>(null);

  const {
    connected,
    acceptInvite,
    attachmentsByMessageId,
    currentUserId,
    loading,
    members,
    messages,
    pendingInvites,
    peerOnlineByUserId,
    roomMembersByRoomId,
    rooms,
    selectedRoom,
    selectedRoomId,
    sendAttachment,
    sendMessage,
    setSelectedRoomId,
    startDirectChatByPhone,
    startingChat,
    statusMessage,
    userSummaries,
    rejectInvite,
  } = useChatRooms(session);

  const getPeerForRoom = (room: BackendRoom | null) => {
    if (!room || !currentUserId || room.type !== "DIRECT") return null;
    const roomMembers = roomMembersByRoomId[room.id] ?? (room.id === selectedRoomId ? members : []);
    const peerMember = roomMembers.find((member) => member.userId !== currentUserId);
    return peerMember ? userSummaries[peerMember.userId] ?? null : null;
  };

  const getRoomPresentation = (room: BackendRoom | null) => {
    const peer = getPeerForRoom(room);
    if (peer) {
      return {
        title: resolveUserDisplayName(peer),
        subtitle: peer.phone,
        avatarUrl: peer.avatarUrl,
      };
    }
    return {
      title: room?.name?.trim() || (room?.type === "DIRECT" ? "Chat riêng" : "Nhóm"),
      subtitle: room?.type === "DIRECT" ? "Direct" : `${members.length} thành viên`,
      avatarUrl: null,
    };
  };

  const getPeerOnline = (room: BackendRoom | null) => {
    if (!room || !currentUserId) return false;
    const roomMembers = roomMembersByRoomId[room.id] ?? (room.id === selectedRoomId ? members : []);
    const peerMember = roomMembers.find((member) => member.userId !== currentUserId);
    return peerMember ? Boolean(peerOnlineByUserId[peerMember.userId]) : false;
  };

  // Clear found user when query is cleared
  useEffect(() => {
    if (!phoneQuery.trim()) {
      setFoundUser(null);
      setSearchError(null);
    }
  }, [phoneQuery]);

  const handleSearch = async () => {
    if (!phoneQuery.trim() || !session) return;
    setSearching(true);
    setFoundUser(null);
    setSearchError(null);
    try {
      const user = await backend.findUserByPhone(phoneQuery.trim(), session);
      setFoundUser(user);
    } catch (e) {
      setSearchError(e instanceof Error ? e.message : "Không tìm thấy số điện thoại.");
    } finally {
      setSearching(false);
    }
  };

  const handleOpenFoundChat = async () => {
    if (!foundUser) return;
    await startDirectChatByPhone(phoneQuery.trim());
    setPhoneQuery("");
    setFoundUser(null);
  };

  const handleSend = async () => {
    if (!draft.trim() || sending) return;
    const content = draft.trim();
    setDraft("");
    setSending(true);
    try {
      const sent = await sendMessage(content);
      if (!sent) setDraft((current) => current || content);
    } finally {
      setSending(false);
    }
  };

  // If no session
  if (!session) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyTitle}>Tin nhắn</Text>
        <Text style={styles.emptyBody}>Đăng nhập để xem hội thoại của bạn.</Text>
      </View>
    );
  }

  // ── Chat panel view ──
  if (selectedRoomId && selectedRoom) {
    const presentation = getRoomPresentation(selectedRoom);
    return (
      <ChatPanel
        currentUserId={currentUserId}
        messages={messages}
        attachmentsByMessageId={attachmentsByMessageId}
        members={members}
        connected={connected}
        peerOnline={getPeerOnline(selectedRoom)}
        userSummaries={userSummaries}
        loading={loading}
        selectedRoom={selectedRoom}
        roomTitle={presentation.title}
        roomSubtitle={presentation.subtitle}
        roomAvatarUrl={presentation.avatarUrl}
        draft={draft}
        setDraft={setDraft}
        sending={sending}
        onSend={handleSend}
        onSendAttachment={sendAttachment}
        onBack={() => setSelectedRoomId(null)}
      />
    );
  }

  // ── Conversation list view (Messenger-style) ──
  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.messengerTitle}>Tin nhắn</Text>
        <View style={styles.headerRight}>
          <View style={[styles.statusPill, currentUserId && styles.statusPillLive]}>
            <View style={[styles.statusDot, currentUserId && styles.statusDotLive]} />
            <Text style={[styles.statusText, currentUserId && styles.statusTextLive]}>
              {currentUserId ? "Online" : "Offline"}
            </Text>
          </View>
          {onClose ? (
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>×</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Search bar */}
      <View style={styles.searchBar}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          value={phoneQuery}
          onChangeText={setPhoneQuery}
          placeholder="Tìm kiếm qua số điện thoại..."
          placeholderTextColor={colors.muted}
          keyboardType="phone-pad"
          style={styles.searchInput}
          returnKeyType="search"
          onSubmitEditing={handleSearch}
        />
        {phoneQuery.length > 0 && (
          <Pressable
            onPress={handleSearch}
            disabled={searching}
            style={[styles.searchGoBtn, searching && { opacity: 0.5 }]}
          >
            {searching ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <Text style={styles.searchGoBtnText}>Tìm</Text>
            )}
          </Pressable>
        )}
      </View>

      {/* Search error */}
      {searchError ? (
        <Text style={styles.searchError}>{searchError}</Text>
      ) : null}

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
      >
        {/* Found user result */}
        {foundUser ? (
          <FoundUserCard
            user={foundUser}
            onPress={handleOpenFoundChat}
            loading={startingChat}
          />
        ) : null}

        {pendingInvites.length > 0 && !foundUser ? (
          <>
            <Text style={styles.sectionLabel}>LỜI MỜI CHAT</Text>
            {pendingInvites.map((invite) => (
              <View key={invite.id} style={styles.inviteCard}>
                <Avatar
                  name={resolveAvatarName(resolveUserDisplayName(invite.inviter))}
                  avatarUrl={invite.inviter.avatarUrl}
                  size={48}
                />
                <View style={styles.inviteInfo}>
                  <Text style={styles.inviteName} numberOfLines={1}>
                    {resolveUserDisplayName(invite.inviter)}
                  </Text>
                  <Text style={styles.invitePhone} numberOfLines={1}>
                    {invite.inviter.phone} muốn kết bạn/chat
                  </Text>
                </View>
                <Pressable
                  onPress={() => void acceptInvite(invite.id)}
                  disabled={startingChat}
                  style={styles.inviteAccept}
                >
                  <Text style={styles.inviteAcceptText}>Accept</Text>
                </Pressable>
                <Pressable
                  onPress={() => void rejectInvite(invite.id)}
                  disabled={startingChat}
                  style={styles.inviteReject}
                >
                  <Text style={styles.inviteRejectText}>×</Text>
                </Pressable>
              </View>
            ))}
          </>
        ) : null}

        {/* Active stories / recent contacts row */}
        {rooms.length > 0 && !foundUser ? (
          <>
            <View style={styles.storyRow}>
              {rooms.slice(0, 6).map((room) => {
                const presentation = getRoomPresentation(room);
                return (
                  <Pressable
                    key={room.id}
                    onPress={() => setSelectedRoomId(room.id)}
                    style={styles.storyItem}
                  >
                    <View style={styles.storyAvatarRing}>
                      <Avatar
                        name={resolveAvatarName(presentation.title)}
                        avatarUrl={presentation.avatarUrl}
                        size={52}
                      />
                      {getPeerOnline(room) ? <View style={styles.storyOnlineBadge} /> : null}
                    </View>
                    <Text style={styles.storyName} numberOfLines={1}>
                      {presentation.title}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.divider} />
          </>
        ) : null}

        {/* Conversation list */}
        {!foundUser ? (
          <>
            {loading ? (
              <View style={styles.loader}>
                <ActivityIndicator color={colors.berry} />
              </View>
            ) : rooms.length === 0 ? (
              <View style={styles.emptyConv}>
                <Text style={styles.emptyConvEmoji}>💬</Text>
                <Text style={styles.emptyTitle}>Chưa có hội thoại</Text>
                <Text style={styles.emptyBody}>
                  Tìm số điện thoại ở trên để bắt đầu chat.
                </Text>
              </View>
            ) : (
              <>
                <Text style={styles.sectionLabel}>HỘI THOẠI GẦN ĐÂY</Text>
                {rooms.map((room) => {
                  const presentation = getRoomPresentation(room);
                  return (
                    <ConvRow
                      key={room.id}
                      title={presentation.title}
                      subtitle={presentation.subtitle}
                      avatarUrl={presentation.avatarUrl}
                      online={getPeerOnline(room)}
                      lastMsg={room.lastMessage ?? undefined}
                      lastMessageAt={room.lastMessageAt}
                      unreadCount={room.unreadCount ?? 0}
                      onPress={() => setSelectedRoomId(room.id)}
                      active={room.id === selectedRoomId}
                    />
                  );
                })}
              </>
            )}
          </>
        ) : null}

        {statusMessage ? (
          <Text style={styles.statusMsg}>{statusMessage}</Text>
        ) : null}
      </ScrollView>

    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.canvas,
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  messengerTitle: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 26,
    letterSpacing: -0.5,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceWarm,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  statusPillLive: { backgroundColor: colors.successSoft },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.muted,
  },
  statusDotLive: { backgroundColor: colors.success },
  statusText: { color: colors.muted, fontFamily: fonts.semiBold, fontSize: 12 },
  statusTextLive: { color: colors.success },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.surfaceWarm,
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: {
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 24,
    lineHeight: 26,
  },

  // Search bar
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    gap: 8,
    ...shadow,
  },
  searchIcon: { fontSize: 16 },
  searchInput: {
    flex: 1,
    height: 44,
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  searchGoBtn: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.berry,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 52,
  },
  searchGoBtnText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  searchError: {
    color: colors.coral,
    fontFamily: fonts.medium,
    fontSize: 13,
    marginHorizontal: 20,
    marginBottom: 10,
  },

  listContent: {
    paddingBottom: 80,
  },

  // Section label
  sectionLabel: {
    color: colors.muted,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.4,
    marginHorizontal: 20,
    marginBottom: 12,
    marginTop: 4,
  },

  // Found user card
  foundCard: {
    marginHorizontal: 20,
    marginBottom: 18,
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: 22,
    paddingVertical: 22,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow,
  },
  foundCardPressed: { opacity: 0.82 },
  foundAvatarWrap: { position: "relative" },
  avatarPresenceWrap: {
    position: "relative",
  },
  onlineBadge: {
    position: "absolute",
    right: 0,
    bottom: 1,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.success,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  foundAvatarOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 32,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  foundName: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 16,
  },
  foundPhone: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginTop: -4,
  },
  foundBadge: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.berry,
    marginTop: 4,
  },
  foundBadgeText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  inviteCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 12,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow,
  },
  inviteInfo: {
    flex: 1,
  },
  inviteName: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  invitePhone: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginTop: 3,
  },
  inviteAccept: {
    minWidth: 66,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.pill,
    backgroundColor: colors.berry,
  },
  inviteAcceptText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 12,
  },
  inviteReject: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: colors.surfaceWarm,
  },
  inviteRejectText: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 22,
  },

  // Stories row
  storyRow: {
    flexDirection: "row",
    paddingHorizontal: 12,
    marginBottom: 12,
    gap: 4,
  },
  storyItem: {
    alignItems: "center",
    width: 72,
  },
  storyAvatarRing: {
    position: "relative",
    borderRadius: 30,
    borderWidth: 2.5,
    borderColor: colors.berry,
    padding: 2,
    marginBottom: 6,
  },
  storyOnlineBadge: {
    position: "absolute",
    right: 1,
    bottom: 3,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: colors.success,
    borderWidth: 2,
    borderColor: colors.canvas,
  },
  storyName: {
    color: colors.inkSoft,
    fontFamily: fonts.medium,
    fontSize: 11,
    textAlign: "center",
    width: 64,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginHorizontal: 16,
    marginBottom: 14,
  },

  // Conversation row
  convRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 13,
  },
  convRowPressed: { backgroundColor: colors.berrySoft },
  convInfo: { flex: 1 },
  convName: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 15,
    marginBottom: 3,
  },
  convNameUnread: {
    fontFamily: fonts.bold,
  },
  convPreview: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  convPreviewUnread: {
    color: colors.ink,
    fontFamily: fonts.bold,
  },
  unreadRight: {
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minWidth: 28,
  },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    overflow: "hidden",
    paddingHorizontal: 6,
    backgroundColor: colors.berry,
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 11,
    lineHeight: 22,
    textAlign: "center",
  },
  unreadDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.berry,
  },
  activeDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.berry,
  },

  // Loader / empty
  loader: { paddingVertical: 40, alignItems: "center" },
  emptyConv: { alignItems: "center", paddingTop: 60, paddingHorizontal: 32 },
  emptyConvEmoji: { fontSize: 48, marginBottom: 14 },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyTitle: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 17,
    textAlign: "center",
  },
  emptyBody: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
    textAlign: "center",
  },

  statusMsg: {
    color: colors.berry,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginHorizontal: 20,
    marginTop: 8,
  },

  // ── Chat panel ───────────────────────────────────────────────────────────
  chatPanelWrap: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: 10,
    ...shadow,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  backBtnText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 30,
    lineHeight: 32,
  },
  chatHeaderInfo: { flex: 1 },
  chatHeaderName: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  chatHeaderPhone: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
    marginTop: 1,
  },
  chatStatusRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  chatDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.muted,
  },
  chatDotLive: { backgroundColor: colors.success },
  chatStatusText: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
  },

  msgLoader: { flex: 1, alignItems: "center", justifyContent: "center" },
  msgListWrap: { flex: 1 },
  msgList: { flexGrow: 1, padding: 14, gap: 10, paddingBottom: 16 },

  msgRow: { flexDirection: "row", alignItems: "flex-end", gap: 7 },
  msgRowMine: { flexDirection: "row-reverse" },

  bubble: {
    maxWidth: "78%",
    borderRadius: 18,
    borderBottomLeftRadius: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  bubbleMine: {
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 5,
    backgroundColor: colors.berry,
    borderColor: colors.berry,
  },
  bubbleText: { color: colors.ink, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  bubbleTextMine: { color: colors.white },
  messageImage: {
    width: 190,
    height: 190,
    borderRadius: 14,
    marginBottom: 7,
    backgroundColor: colors.canvas,
  },
  fileAttachment: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 7,
  },
  fileAttachmentIcon: {
    color: colors.berry,
    fontSize: 18,
  },
  fileAttachmentIconMine: {
    color: colors.white,
  },
  fileAttachmentText: {
    flex: 1,
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
  },

  emptyMsgs: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyMsgsText: { color: colors.ink, fontFamily: fonts.bold, fontSize: 16 },
  emptyMsgsSub: { color: colors.muted, fontFamily: fonts.medium, fontSize: 13, marginTop: 6 },

  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  composerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  composerIconText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 22,
  },
  composerInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 96,
    borderRadius: radii.pill,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.berry,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.4 },
  sendBtnText: { color: colors.white, fontFamily: fonts.bold, fontSize: 20, lineHeight: 22 },
  emojiTray: {
    maxHeight: 176,
    paddingHorizontal: 14,
    paddingTop: 2,
    paddingBottom: 10,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  emojiTrayContent: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingBottom: 4,
  },
  emojiBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
  },
  emojiText: {
    fontSize: 20,
  },
  attachBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.28)",
    justifyContent: "flex-end",
  },
  attachSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    gap: 10,
  },
  attachTitle: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 16,
    marginBottom: 2,
  },
  attachInput: {
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 14,
    paddingHorizontal: 14,
  },
  attachActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 4,
  },
  attachCancel: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceWarm,
  },
  attachCancelText: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  attachSend: {
    minWidth: 72,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.berry,
  },
  attachSendText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
});
