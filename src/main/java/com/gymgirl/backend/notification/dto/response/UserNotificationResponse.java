package com.gymgirl.backend.notification.dto.response;

import java.time.Instant;
import java.util.UUID;

public record UserNotificationResponse(
        UUID id,
        String type,
        String title,
        String body,
        String targetType,
        String targetId,
        Instant readAt,
        Instant createdAt
) {
}
