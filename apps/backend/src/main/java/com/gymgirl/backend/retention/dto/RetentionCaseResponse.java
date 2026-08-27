package com.gymgirl.backend.retention.dto;

import com.gymgirl.backend.retention.model.RetentionCaseStatus;
import com.gymgirl.backend.retention.model.RetentionRiskLevel;
import com.gymgirl.backend.retention.model.RetentionRiskType;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record RetentionCaseResponse(
        UUID id,
        UUID customerId,
        String customerCode,
        String customerName,
        String phone,
        UUID customerPackageId,
        String packageName,
        String packageStatus,
        int totalSessions,
        int completedSessions,
        int remainingSessions,
        Integer checkInsLast30Days,
        Integer cancelledBookingsLast30Days,
        Integer noShowBookingsLast30Days,
        Instant lastCheckInAt,
        Instant expiresAt,
        UUID coachId,
        String coachName,
        int riskScore,
        RetentionRiskLevel riskLevel,
        RetentionCaseStatus status,
        RetentionRiskType primaryRiskReason,
        String followUpStatus,
        Instant openedAt,
        Instant updatedAt,
        List<RetentionRiskResponse> risks,
        List<CustomerFollowUpResponse> followUps
) {
}
