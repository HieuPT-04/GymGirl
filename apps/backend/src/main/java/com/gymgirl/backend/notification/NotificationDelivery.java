package com.gymgirl.backend.notification;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.UUID;

public record NotificationDelivery(
        UUID eventId,
        String idempotencyKey,
        String eventType,
        UUID aggregateId,
        JsonNode payload
) {
}
