package com.gymgirl.backend.room.dto;

import com.gymgirl.backend.room.enums.RoomType;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.UUID;

@Getter
@Builder
public class RoomConversationResponse {

    private UUID id;
    private RoomType type;
    private String name;
    private UUID ownerId;
    private LocalDateTime createdAt;
    private String lastMessage;
    private LocalDateTime lastMessageAt;
    private long unreadCount;
}
