package com.gymgirl.backend.membership.dto.response;

import java.math.BigDecimal;
import java.util.UUID;

public record TrainingGoalResponse(
        UUID id,
        BigDecimal targetWeightKg,
        BigDecimal targetBodyFatPercentage,
        BigDecimal targetWaistCm,
        String note
) {
}
