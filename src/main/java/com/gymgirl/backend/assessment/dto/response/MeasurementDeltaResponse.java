package com.gymgirl.backend.assessment.dto.response;

import java.math.BigDecimal;

public record MeasurementDeltaResponse(
        BigDecimal heightCm,
        BigDecimal weightKg,
        BigDecimal bmi,
        BigDecimal bodyFatPercentage,
        BigDecimal muscleMassKg,
        BigDecimal visceralFatLevel,
        BigDecimal bustCm,
        BigDecimal waistCm,
        BigDecimal abdomenCm,
        BigDecimal hipCm,
        BigDecimal thighCm,
        BigDecimal armCm
) {
}
