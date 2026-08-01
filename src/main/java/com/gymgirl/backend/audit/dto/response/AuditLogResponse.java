package com.gymgirl.backend.audit.dto.response;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.UUID;

public record AuditLogResponse(
        UUID id,
        UUID actorId,
        UUID branchId,
        String action,
        String targetType,
        String targetId,
        JsonNode beforeState,
        JsonNode afterState,
        String reason,
        Instant createdAt
) {
}
