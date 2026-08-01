package com.gymgirl.backend.report.dto.response;

import java.math.BigDecimal;

public record OperationMetrics(
        long openedClasses,
        long closedClasses,
        long totalCapacity,
        long occupiedSlots,
        long checkedIn,
        long completed,
        long noShow,
        long cancelled,
        BigDecimal occupancyRate
) {
}
