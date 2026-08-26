package com.gymgirl.backend.room.dto;

import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
public class CreateDirectRoomRequest {

    private UUID userA;
    private UUID userB;
}