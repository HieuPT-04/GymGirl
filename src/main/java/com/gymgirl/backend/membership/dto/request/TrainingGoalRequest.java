package com.gymgirl.backend.membership.dto.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record TrainingGoalRequest(
        @DecimalMin("0.01") @Digits(integer = 4, fraction = 2)
        BigDecimal targetWeightKg,
        @DecimalMin("0.00") @DecimalMax("100.00") @Digits(integer = 3, fraction = 2)
        BigDecimal targetBodyFatPercentage,
        @DecimalMin("0.01") @Digits(integer = 4, fraction = 2)
        BigDecimal targetWaistCm,
        @Size(max = 1000) String note
) {
}
