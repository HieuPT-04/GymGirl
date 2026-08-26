package com.gymgirl.backend.room.dto;

import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class DirectChatInviteRequest {

    private UUID invitedUserId;
}
