package com.gymgirl.backend.branch.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.time.LocalTime;

public record UpdateBranchOperationSettingsRequest(
        boolean publishAnytime,
        @Min(-7) @Max(0) Integer publishDayOffset,
        LocalTime publishStartTime,
        LocalTime publishEndTime
) {
}
