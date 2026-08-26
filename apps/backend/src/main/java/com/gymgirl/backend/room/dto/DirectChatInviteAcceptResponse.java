package com.gymgirl.backend.room.dto;

import com.gymgirl.backend.room.entities.Room;

public record DirectChatInviteAcceptResponse(
        DirectChatInviteResponse invite,
        Room room
) {
}
