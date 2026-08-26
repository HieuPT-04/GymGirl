package com.gymgirl.backend.room.dto;

import com.gymgirl.backend.room.enums.RoomRole;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ChangeRoomRoleRequest {
    private RoomRole role;
}