import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { AuthSession } from "../services/backendApi";
import { useChatRooms } from "../hooks/useChatRooms";
import { colors, fonts, radii, shadow } from "../theme";

export function ChatScreen({
  session,
  onClose,
}: {
  session: AuthSession | null;
  onClose?: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [phoneQuery, setPhoneQuery] = useState("");
  const {
    connected,
    currentUserId,
    loading,
    members,
    messages,
    refresh,
    rooms,
    selectedRoom,
    selectedRoomId,
    sendMessage,
    setSelectedRoomId,
    startDirectChatByPhone,
    startingChat,
    statusMessage,
  } = useChatRooms(session);

  const handleSend = () => {
    if (!draft.trim()) return;
    const sent = sendMessage(draft);
    if (sent) {
      setDraft("");
    }
  };

  const handleStartChat = () => {
    if (!phoneQuery.trim() || startingChat) return;
    void startDirectChatByPhone(phoneQuery);
  };

  if (!session) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyTitle}>Tin nhắn</Text>
        <Text style={styles.emptyBody}>Đăng nhập để xem hội thoại của bạn.</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>CHAT REALTIME</Text>
          <Text style={styles.title}>Tin nhắn</Text>
        </View>
        <View style={styles.headerActions}>
          <View style={[styles.statusPill, connected && styles.statusPillLive]}>
            <View style={[styles.statusDot, connected && styles.statusDotLive]} />
            <Text style={[styles.statusText, connected && styles.statusTextLive]}>
              {connected ? "Live" : "Offline"}
            </Text>
          </View>
          {onClose ? (
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>×</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.roomList}
      >
        {rooms.map((room) => {
          const active = room.id === selectedRoomId;
          return (
            <Pressable
              key={room.id}
              onPress={() => setSelectedRoomId(room.id)}
              style={[styles.roomChip, active && styles.roomChipActive]}
            >
              <Text style={[styles.roomChipText, active && styles.roomChipTextActive]}>
                {room.name?.trim() || (room.type === "DIRECT" ? "Chat riêng" : "Nhóm")}
              </Text>
            </Pressable>
          );
        })}
        <Pressable onPress={() => void refresh()} style={styles.refreshChip}>
          <Text style={styles.refreshText}>Tải lại</Text>
        </Pressable>
      </ScrollView>

      <View style={styles.searchBox}>
        <TextInput
          value={phoneQuery}
          onChangeText={setPhoneQuery}
          placeholder="Nhập số điện thoại để kết bạn/chat"
          placeholderTextColor={colors.muted}
          keyboardType="phone-pad"
          style={styles.searchInput}
        />
        <Pressable
          onPress={handleStartChat}
          disabled={!phoneQuery.trim() || startingChat}
          style={[
            styles.searchButton,
            (!phoneQuery.trim() || startingChat) && styles.searchButtonDisabled,
          ]}
        >
          <Text style={styles.searchButtonText}>
            {startingChat ? "..." : "Tìm"}
          </Text>
        </Pressable>
      </View>

      {statusMessage ? <Text style={styles.statusMessage}>{statusMessage}</Text> : null}

      <View style={styles.chatPanel}>
        {loading ? (
          <View style={styles.loader}>
            <ActivityIndicator size="small" color={colors.berry} />
          </View>
        ) : rooms.length === 0 ? (
          <View style={styles.emptyConversation}>
            <Text style={styles.emptyTitle}>Chưa có phòng chat</Text>
            <Text style={styles.emptyBody}>
              Khi backend tạo room cho bạn, hội thoại sẽ xuất hiện ở đây.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.conversationHeader}>
              <Text style={styles.conversationTitle}>
                {selectedRoom?.name?.trim() ||
                  (selectedRoom?.type === "DIRECT" ? "Chat riêng" : "Nhóm")}
              </Text>
              <Text style={styles.conversationMeta}>
                {members.length} thành viên
              </Text>
            </View>

            <FlatList
              data={messages}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.messages}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const mine = item.senderId === currentUserId;
                return (
                  <View style={[styles.messageRow, mine && styles.messageRowMine]}>
                    <View style={[styles.bubble, mine && styles.bubbleMine]}>
                      <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>
                        {item.content}
                      </Text>
                    </View>
                  </View>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptyConversation}>
                  <Text style={styles.emptyTitle}>Chưa có tin nhắn</Text>
                  <Text style={styles.emptyBody}>Gửi tin đầu tiên để test realtime.</Text>
                </View>
              }
            />
          </>
        )}
      </View>

      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Nhập tin nhắn..."
          placeholderTextColor={colors.muted}
          style={styles.input}
          multiline
        />
        <Pressable
          onPress={handleSend}
          disabled={!selectedRoomId || !connected || !draft.trim()}
          style={[
            styles.sendButton,
            (!selectedRoomId || !connected || !draft.trim()) && styles.sendButtonDisabled,
          ]}
        >
          <Text style={styles.sendButtonText}>Gửi</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  kicker: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 12,
  },
  title: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 28,
    marginTop: 4,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceWarm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusPillLive: {
    backgroundColor: colors.successSoft,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.muted,
  },
  statusDotLive: {
    backgroundColor: colors.success,
  },
  statusText: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  statusTextLive: {
    color: colors.success,
  },
  closeButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: colors.surfaceWarm,
  },
  closeButtonText: {
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 26,
    lineHeight: 28,
  },
  roomList: {
    gap: 10,
    paddingBottom: 14,
  },
  roomChip: {
    height: 40,
    justifyContent: "center",
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 15,
  },
  roomChipActive: {
    backgroundColor: colors.berry,
    borderColor: colors.berry,
  },
  roomChipText: {
    color: colors.inkSoft,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  roomChipTextActive: {
    color: colors.white,
  },
  refreshChip: {
    height: 40,
    justifyContent: "center",
    borderRadius: radii.pill,
    backgroundColor: colors.berrySoft,
    paddingHorizontal: 15,
  },
  refreshText: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 13,
    paddingHorizontal: 13,
  },
  searchButton: {
    minWidth: 62,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.md,
    backgroundColor: colors.berry,
    paddingHorizontal: 14,
  },
  searchButtonDisabled: {
    opacity: 0.45,
  },
  searchButtonText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  statusMessage: {
    color: colors.berry,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginBottom: 10,
  },
  chatPanel: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
    ...shadow,
  },
  loader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  conversationHeader: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  conversationTitle: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  conversationMeta: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginTop: 3,
  },
  messages: {
    padding: 14,
    gap: 10,
  },
  messageRow: {
    alignItems: "flex-start",
  },
  messageRowMine: {
    alignItems: "flex-end",
  },
  bubble: {
    maxWidth: "82%",
    borderRadius: 16,
    borderBottomLeftRadius: 5,
    backgroundColor: colors.surfaceWarm,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  bubbleMine: {
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 5,
    backgroundColor: colors.berry,
  },
  bubbleText: {
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  bubbleTextMine: {
    color: colors.white,
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingVertical: 12,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 96,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  sendButton: {
    minWidth: 62,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.md,
    backgroundColor: colors.berry,
    paddingHorizontal: 14,
  },
  sendButtonDisabled: {
    opacity: 0.45,
  },
  sendButtonText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 14,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  emptyConversation: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 22,
  },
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
});
