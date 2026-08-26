package com.gymgirl.backend.auth.dto.response;

import java.time.Instant;
import java.util.UUID;

public record UserPresenceResponse(
        UUID userId,
        boolean online,
        Instant lastSeenAt
) {
}
