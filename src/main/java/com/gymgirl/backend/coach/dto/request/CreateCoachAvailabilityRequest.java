package com.gymgirl.backend.coach.dto.request;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;

public record CreateCoachAvailabilityRequest(
        @NotNull Instant startsAt,
        @NotNull Instant endsAt
) {
}
