package com.gymgirl.backend.schedule.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public record CreateSupplementalClassSessionRequest(
        @NotNull Instant startsAt,
        @NotBlank @Size(max = 50) String planCode,
        @Min(1) @Max(20) int planCapacity,
        @NotNull UUID coachId,
        @NotBlank @Size(max = 500) String reason
) {
}
