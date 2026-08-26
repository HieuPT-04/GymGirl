package com.gymgirl.backend.room.dto;

import lombok.*;

import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RoomEvent {

    private String type;
    private UUID roomId;
    private UUID userId;
    private String message;
}