package com.gymgirl.backend.branch.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.LocalTime;

public record UpdateBranchOperationSettingsRequest(
        @Min(-7) @Max(0) int publishDayOffset,
        @NotNull LocalTime publishStartTime,
        @NotNull LocalTime publishEndTime
) {
}
