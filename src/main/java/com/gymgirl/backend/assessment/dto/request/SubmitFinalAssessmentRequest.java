package com.gymgirl.backend.assessment.dto.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record SubmitFinalAssessmentRequest(
        @NotNull @DecimalMin("1.00") @Digits(integer = 4, fraction = 2)
        BigDecimal heightCm,
        @NotNull @DecimalMin("1.00") @Digits(integer = 4, fraction = 2)
        BigDecimal weightKg,
        @DecimalMin("0.00") @DecimalMax("100.00")
        @Digits(integer = 3, fraction = 2)
        BigDecimal bodyFatPercentage,
        @DecimalMin("0.01") @Digits(integer = 4, fraction = 2)
        BigDecimal muscleMassKg,
        @DecimalMin("0.00") @Digits(integer = 3, fraction = 2)
        BigDecimal visceralFatLevel,
        @DecimalMin("0.01") @Digits(integer = 4, fraction = 2)
        BigDecimal bustCm,
        @DecimalMin("0.01") @Digits(integer = 4, fraction = 2)
        BigDecimal waistCm,
        @DecimalMin("0.01") @Digits(integer = 4, fraction = 2)
        BigDecimal abdomenCm,
        @DecimalMin("0.01") @Digits(integer = 4, fraction = 2)
        BigDecimal hipCm,
        @DecimalMin("0.01") @Digits(integer = 4, fraction = 2)
        BigDecimal thighCm,
        @DecimalMin("0.01") @Digits(integer = 4, fraction = 2)
        BigDecimal armCm,
        @NotBlank @Size(max = 2000) String comment
) {
}
