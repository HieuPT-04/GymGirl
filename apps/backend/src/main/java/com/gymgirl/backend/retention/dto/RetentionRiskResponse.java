package com.gymgirl.backend.retention.dto;

import com.gymgirl.backend.retention.model.RetentionRiskType;
import java.time.Instant;
import java.util.UUID;

public record RetentionRiskResponse(
        UUID id,
        RetentionRiskType type,
        int score,
        String label,
        Instant detectedAt,
        String metadata
) {
}
