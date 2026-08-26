package com.gymgirl.backend.Message.services;

import com.gymgirl.backend.Message.entities.Message;
import com.gymgirl.backend.Message.entities.MessageReaction;
import com.gymgirl.backend.Message.repositories.MessageReactionRepository;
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
public class MessageReactionService {

    private final MessageReactionRepository messageReactionRepository;
    private final MessageRepository messageRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final MessageRealtimePublisher messageRealtimePublisher;

    @Transactional
    public MessageReaction addReaction(
            UUID messageId,
            UUID userId,
            String reaction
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

        if (reaction == null || reaction.isBlank()) {
            throw new AppException(ErrorCode.MESSAGE_REACTION_REQUIRED);
        }

        MessageReaction existing =
                messageReactionRepository
                        .findByMessageIdAndUserIdAndReaction(
                                messageId,
                                userId,
                                reaction
                        )
                        .orElse(null);

        if (existing != null) {
            return existing;
        }

        MessageReaction newReaction =
                MessageReaction.builder()
                        .messageId(messageId)
                        .userId(userId)
                        .reaction(reaction)
                        .createdAt(LocalDateTime.now())
                        .build();

        MessageReaction saved =
                messageReactionRepository.save(newReaction);

        messageRealtimePublisher.reactionAdded(message.getRoomId(), saved);

        return saved;
    }

    @Transactional
    public void removeReaction(
            UUID messageId,
            UUID userId,
            String reaction
    ) {
        Message message = messageRepository.findById(messageId)
                .orElseThrow(() ->
                        new AppException(ErrorCode.MESSAGE_NOT_FOUND));

        MessageReaction existing =
                messageReactionRepository
                        .findByMessageIdAndUserIdAndReaction(
                                messageId,
                                userId,
                                reaction
                        )
                        .orElseThrow(() ->
                                new AppException(ErrorCode.MESSAGE_REACTION_NOT_FOUND));

        messageReactionRepository.delete(existing);

        messageRealtimePublisher.reactionRemoved(message.getRoomId(), existing);
    }

    public List<MessageReaction> getReactions(UUID messageId) {
        if (!messageRepository.existsById(messageId)) {
            throw new AppException(ErrorCode.MESSAGE_NOT_FOUND);
        }

        return messageReactionRepository.findByMessageId(messageId);
    }
}
