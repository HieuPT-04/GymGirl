package com.gymgirl.backend.schedule.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public record CreateClassSessionsRequest(
        @NotNull Instant startsAt,
        @NotBlank @Size(max = 50) String planCode,
        @Min(1) @Max(20) int planCapacity,
        @Min(1) @Max(50) int classCount
) {
}
