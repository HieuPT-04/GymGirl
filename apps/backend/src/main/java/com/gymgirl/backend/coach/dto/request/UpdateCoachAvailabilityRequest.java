package com.gymgirl.backend.coach.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public record UpdateCoachAvailabilityRequest(
        @NotNull Instant startsAt,
        @NotNull Instant endsAt,
        @Size(max = 500) String overrideReason
) {
}
