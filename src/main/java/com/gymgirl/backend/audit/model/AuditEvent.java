package com.gymgirl.backend.audit.model;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.UUID;

public record AuditEvent(
        UUID actorId,
        UUID branchId,
        String action,
        String targetType,
        String targetId,
        JsonNode beforeState,
        JsonNode afterState,
        String reason
) {
}
