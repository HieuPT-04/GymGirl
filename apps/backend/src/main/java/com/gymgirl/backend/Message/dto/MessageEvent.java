package com.gymgirl.backend.Message.dto;

import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MessageEvent {

    private String type;
    private UUID roomId;
    private UUID messageId;
    private UUID userId;
    private String content;
    private LocalDateTime createdAt;
    private String reaction;
    private UUID attachmentId;
}
