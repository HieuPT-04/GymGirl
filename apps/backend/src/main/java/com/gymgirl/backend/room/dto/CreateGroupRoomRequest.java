package com.gymgirl.backend.room.dto;

import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.UUID;

@Getter
@Setter
public class CreateGroupRoomRequest {

    private UUID ownerId;
    private String name;
    private List<UUID> memberIds;
}