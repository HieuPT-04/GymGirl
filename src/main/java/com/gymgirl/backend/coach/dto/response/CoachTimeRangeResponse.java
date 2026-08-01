package com.gymgirl.backend.coach.dto.response;

import java.time.Instant;
import java.util.UUID;

public record CoachTimeRangeResponse(
        UUID id,
        Instant startsAt,
        Instant endsAt,
        String type,
        String reason
) {
}
