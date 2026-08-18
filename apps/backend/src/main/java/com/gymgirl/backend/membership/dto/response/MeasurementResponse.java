package com.gymgirl.backend.membership.dto.response;

import com.gymgirl.backend.membership.model.MeasurementType;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record MeasurementResponse(
        UUID id,
        MeasurementType measurementType,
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
        BigDecimal armCm,
        Instant measuredAt
) {
}
