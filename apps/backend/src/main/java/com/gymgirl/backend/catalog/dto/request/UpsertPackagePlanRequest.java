package com.gymgirl.backend.catalog.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpsertPackagePlanRequest(
        @NotBlank @Size(max = 50) String code,
        @NotBlank @Size(max = 150) String name,
        @Min(0) long priceVnd,
        @Min(1) int capacity,
        @Min(1) int totalSessions,
        @Min(0) int displayOrder,
        @NotNull Boolean active
) {
}
