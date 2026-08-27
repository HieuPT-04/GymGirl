package com.gymgirl.backend.retention.dto;

import com.gymgirl.backend.retention.model.FollowUpResult;
import com.gymgirl.backend.retention.model.FollowUpType;
import java.time.Instant;
import java.util.UUID;

public record CustomerFollowUpResponse(
        UUID id,
        UUID retentionCaseId,
        UUID customerId,
        UUID staffId,
        String staffName,
        FollowUpType type,
        FollowUpResult result,
        String note,
        Instant nextFollowUpAt,
        Instant createdAt
) {
}
