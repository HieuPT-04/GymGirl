package com.gymgirl.backend.room.dto;

import com.gymgirl.backend.auth.dto.response.UserSummaryResponse;
import com.gymgirl.backend.room.enums.RoomInviteStatus;
import java.time.LocalDateTime;
import java.util.UUID;

public record DirectChatInviteResponse(
        UUID id,
        UserSummaryResponse inviter,
        UserSummaryResponse invitedUser,
        RoomInviteStatus status,
        LocalDateTime createdAt,
        LocalDateTime respondedAt
) {
}
