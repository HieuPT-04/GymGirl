package com.gymgirl.backend.membership.dto.response;

import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import java.time.Instant;
import java.util.UUID;

public record CustomerPackageResponse(
        UUID id,
        UUID customerId,
        UUID branchId,
        UUID packagePlanId,
        String planCode,
        String planName,
        long priceVnd,
        int capacity,
        int totalSessions,
        int completedSessions,
        int remainingSessions,
        CustomerPackageStatus status,
        Instant activatedAt,
        PaymentResponse payment,
        MeasurementResponse initialMeasurement,
        TrainingGoalResponse goal,
        Instant createdAt
) {
}
