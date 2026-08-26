package com.gymgirl.backend.Message.services;

import com.gymgirl.backend.Message.entities.Message;
import com.gymgirl.backend.Message.entities.MessageRead;
import com.gymgirl.backend.Message.repositories.MessageReadRepository;
import com.gymgirl.backend.Message.repositories.MessageRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.room.repositories.RoomMemberRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MessageReadService {

    private final MessageReadRepository messageReadRepository;
    private final MessageRepository messageRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final MessageRealtimePublisher messageRealtimePublisher;

    @Transactional
    public MessageRead markAsRead(
            UUID messageId,
            UUID userId
    ) {
        Message message = messageRepository.findById(messageId)
                .orElseThrow(() ->
                        new AppException(ErrorCode.MESSAGE_NOT_FOUND));

        boolean isMember =
                roomMemberRepository.existsByRoomIdAndUserId(
                        message.getRoomId(),
                        userId
                );

        if (!isMember) {
            throw new AppException(ErrorCode.ROOM_MEMBER_REQUIRED);
        }

        if (message.getSenderId().equals(userId)) {
            throw new AppException(ErrorCode.MESSAGE_READ_NOT_ALLOWED);
        }

        if (messageReadRepository
                .existsByMessageIdAndUserId(messageId, userId)) {
            throw new AppException(ErrorCode.MESSAGE_ALREADY_READ);
        }

        MessageRead read = MessageRead.builder()
                .messageId(messageId)
                .userId(userId)
                .readAt(LocalDateTime.now())
                .build();

        MessageRead savedRead =
                messageReadRepository.save(read);

        messageRealtimePublisher.messageRead(message.getRoomId(), savedRead);

        return savedRead;
    }

    @Transactional
    public void markRoomAsRead(
            UUID roomId,
            UUID userId
    ) {
        boolean isMember =
                roomMemberRepository.existsByRoomIdAndUserId(
                        roomId,
                        userId
                );

        if (!isMember) {
            throw new AppException(ErrorCode.ROOM_MEMBER_REQUIRED);
        }

        List<Message> unreadMessages =
                messageRepository.findUnreadIncomingMessages(roomId, userId);

        if (unreadMessages.isEmpty()) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        List<MessageRead> reads = unreadMessages.stream()
                .map(message -> MessageRead.builder()
                        .messageId(message.getId())
                        .userId(userId)
                        .readAt(now)
                        .build())
                .toList();

        messageReadRepository.saveAll(reads);
        reads.forEach(read -> messageRealtimePublisher.messageRead(roomId, read));
    }

    public List<MessageRead> getMessageReads(UUID messageId) {
        if (!messageRepository.existsById(messageId)) {
            throw new AppException(ErrorCode.MESSAGE_NOT_FOUND);
        }

        return messageReadRepository.findByMessageId(messageId);
    }
}
