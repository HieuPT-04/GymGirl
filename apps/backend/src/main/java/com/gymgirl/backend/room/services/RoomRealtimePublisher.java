package com.gymgirl.backend.room.services;

import com.gymgirl.backend.room.dto.RoomEvent;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class RoomRealtimePublisher {

    private final SimpMessagingTemplate messagingTemplate;

    public void inviteCreated(UUID roomId, UUID invitedUserId) {
        publish(roomId, "INVITE_CREATED", invitedUserId, "New room invite created");
    }

    public void inviteCancelled(UUID roomId, UUID invitedUserId) {
        publish(roomId, "INVITE_CANCELLED", invitedUserId, "Room invite cancelled");
    }

    public void inviteRejected(UUID roomId, UUID userId) {
        publish(roomId, "INVITE_REJECTED", userId, "Room invite rejected");
    }

    public void memberJoined(UUID roomId, UUID userId) {
        publish(roomId, "MEMBER_JOINED", userId, "Member joined room");
    }

    public void memberLeft(UUID roomId, UUID userId) {
        publish(roomId, "MEMBER_LEFT", userId, "Member left room");
    }

    public void memberKicked(UUID roomId, UUID userId) {
        publish(roomId, "MEMBER_KICKED", userId, "Member was kicked from room");
    }

    public void roleChanged(UUID roomId, UUID userId, String role) {
        publish(roomId, "ROLE_CHANGED", userId, "Role changed to " + role);
    }

    public void ownerTransferred(UUID roomId, UUID newOwnerId) {
        publish(roomId, "OWNER_TRANSFERRED", newOwnerId, "Room ownership transferred");
    }

    private void publish(UUID roomId, String type, UUID userId, String message) {
        messagingTemplate.convertAndSend(
                "/topic/rooms/" + roomId + "/events",
                RoomEvent.builder()
                        .type(type)
                        .roomId(roomId)
                        .userId(userId)
                        .message(message)
                        .build()
        );
    }
}
