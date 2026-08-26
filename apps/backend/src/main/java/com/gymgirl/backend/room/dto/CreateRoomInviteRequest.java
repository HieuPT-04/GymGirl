package com.gymgirl.backend.room.dto;

import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
public class CreateRoomInviteRequest {

    private UUID inviterId;
    private UUID invitedUserId;
}