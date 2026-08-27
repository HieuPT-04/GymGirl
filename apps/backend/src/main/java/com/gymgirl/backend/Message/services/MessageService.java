package com.gymgirl.backend.Message.services;

import com.gymgirl.backend.Message.entities.Message;
import com.gymgirl.backend.Message.repositories.MessageRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.room.repositories.RoomMemberRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MessageService {

    private final MessageRepository messageRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final MessageRealtimePublisher messageRealtimePublisher;

    @Transactional
    public Message editMessage(
            UUID messageId,
            UUID userId,
            String newContent
    ) {
        Message message = messageRepository.findById(messageId)
                .orElseThrow(() ->
                        new AppException(ErrorCode.MESSAGE_NOT_FOUND));

        if (!message.getSenderId().equals(userId)) {
            throw new AppException(ErrorCode.MESSAGE_ACCESS_DENIED);
        }

        if (newContent == null || newContent.isBlank()) {
            throw new AppException(ErrorCode.MESSAGE_CONTENT_REQUIRED);
        }

        message.setContent(newContent.trim());

        Message savedMessage = messageRepository.save(message);

        messageRealtimePublisher.messageUpdated(savedMessage, userId);

        return savedMessage;
    }

    @Transactional
    public void deleteMessage(
            UUID messageId,
            UUID userId
    ) {
        Message message = messageRepository.findById(messageId)
                .orElseThrow(() ->
                        new AppException(ErrorCode.MESSAGE_NOT_FOUND));

        if (!message.getSenderId().equals(userId)) {
            throw new AppException(ErrorCode.MESSAGE_ACCESS_DENIED);
        }

        UUID roomId = message.getRoomId();

        messageRepository.delete(message);

        messageRealtimePublisher.messageDeleted(roomId, messageId, userId);
    }

    @Transactional
    public Message sendMessage(
            UUID roomId,
            UUID senderId,
            String content
    ) {
        boolean isMember =
                roomMemberRepository.existsByRoomIdAndUserId(
                        roomId,
                        senderId
                );

        if (!isMember) {
            throw new AppException(ErrorCode.ROOM_MEMBER_REQUIRED);
        }

        if (content == null || content.isBlank()) {
            throw new AppException(ErrorCode.MESSAGE_CONTENT_REQUIRED);
        }

        Message message = Message.builder()
                .roomId(roomId)
                .senderId(senderId)
                .content(content.trim())
                .createdAt(LocalDateTime.now())
                .build();

        Message savedMessage = messageRepository.save(message);
        messageRealtimePublisher.messageCreated(savedMessage);

        return savedMessage;
    }

    public List<Message> getMessages(UUID roomId) {
        return messageRepository
                .findByRoomIdOrderByCreatedAtAsc(roomId);
    }

    public Page<Message> getMessagesPage(
            UUID roomId,
            UUID userId,
            int page,
            int size
    ) {
        if (userId == null) {
            throw new AppException(ErrorCode.INVALID_REQUEST);
        }

        boolean isMember =
                roomMemberRepository.existsByRoomIdAndUserId(
                        roomId,
                        userId
                );

        if (!isMember) {
            throw new AppException(ErrorCode.ROOM_MEMBER_REQUIRED);
        }

        int normalizedPage = Math.max(0, page);
        int normalizedSize = Math.min(Math.max(1, size), 50);
        PageRequest pageable = PageRequest.of(
                normalizedPage,
                normalizedSize,
                Sort.by(
                        Sort.Order.desc("createdAt"),
                        Sort.Order.desc("id")
                )
        );

        return messageRepository.findByRoomId(roomId, pageable);
    }
}
