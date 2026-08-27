package com.gymgirl.backend.catalog.dto.response;

import java.util.UUID;

public record PackagePlanResponse(
        UUID id,
        String code,
        String name,
        long priceVnd,
        int capacity,
        int totalSessions,
        int displayOrder,
        String status
) {
}
