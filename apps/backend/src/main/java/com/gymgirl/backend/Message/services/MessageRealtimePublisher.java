package com.gymgirl.backend.Message.services;

import com.gymgirl.backend.Message.dto.MessageEvent;
import com.gymgirl.backend.Message.entities.Message;
import com.gymgirl.backend.Message.entities.MessageAttachment;
import com.gymgirl.backend.Message.entities.MessageReaction;
import com.gymgirl.backend.Message.entities.MessageRead;
import com.gymgirl.backend.room.entities.RoomMember;
import com.gymgirl.backend.room.repositories.RoomMemberRepository;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class MessageRealtimePublisher {

    private final SimpMessagingTemplate messagingTemplate;
    private final RoomMemberRepository roomMemberRepository;

    public void messageCreated(Message message) {
        MessageEvent event = MessageEvent.builder()
                .type("MESSAGE_CREATED")
                .roomId(message.getRoomId())
                .messageId(message.getId())
                .userId(message.getSenderId())
                .content(message.getContent())
                .createdAt(message.getCreatedAt())
                .build();

        send(message.getRoomId(), "messages", event);
        roomMemberRepository.findByRoomId(message.getRoomId())
                .stream()
                .map(RoomMember::getUserId)
                .forEach(userId -> sendUserInbox(userId, event));
    }

    public void messageUpdated(Message message, UUID userId) {
        send(message.getRoomId(), "messages", MessageEvent.builder()
                .type("MESSAGE_UPDATED")
                .roomId(message.getRoomId())
                .messageId(message.getId())
                .userId(userId)
                .content(message.getContent())
                .createdAt(message.getCreatedAt())
                .build());
    }

    public void messageDeleted(UUID roomId, UUID messageId, UUID userId) {
        send(roomId, "messages", MessageEvent.builder()
                .type("MESSAGE_DELETED")
                .roomId(roomId)
                .messageId(messageId)
                .userId(userId)
                .build());
    }

    public void messageRead(UUID roomId, MessageRead read) {
        send(roomId, "reads", MessageEvent.builder()
                .type("MESSAGE_READ")
                .roomId(roomId)
                .messageId(read.getMessageId())
                .userId(read.getUserId())
                .build());
    }

    public void reactionAdded(UUID roomId, MessageReaction reaction) {
        send(roomId, "reactions", MessageEvent.builder()
                .type("REACTION_ADDED")
                .roomId(roomId)
                .messageId(reaction.getMessageId())
                .userId(reaction.getUserId())
                .reaction(reaction.getReaction())
                .build());
    }

    public void reactionRemoved(UUID roomId, MessageReaction reaction) {
        send(roomId, "reactions", MessageEvent.builder()
                .type("REACTION_REMOVED")
                .roomId(roomId)
                .messageId(reaction.getMessageId())
                .userId(reaction.getUserId())
                .reaction(reaction.getReaction())
                .build());
    }

    public void attachmentAdded(UUID roomId, MessageAttachment attachment) {
        send(roomId, "attachments", MessageEvent.builder()
                .type("ATTACHMENT_ADDED")
                .roomId(roomId)
                .messageId(attachment.getMessageId())
                .attachmentId(attachment.getId())
                .build());
    }

    private void send(UUID roomId, String channel, Object payload) {
        messagingTemplate.convertAndSend("/topic/rooms/" + roomId + "/" + channel, payload);
    }

    private void sendUserInbox(UUID userId, Object payload) {
        messagingTemplate.convertAndSend("/topic/users/" + userId + "/messages", payload);
    }
}
