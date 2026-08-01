package com.gymgirl.backend.report.dto.response;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record AdminReportResponse(
        UUID branchId,
        LocalDate from,
        LocalDate to,
        UUID coachId,
        String planCode,
        RevenueMetrics revenue,
        OperationMetrics operations,
        PackageMetrics packages,
        CustomerMetrics customers,
        List<CoachDailyLoadResponse> coachDailyLoad,
        ReconciliationMetrics reconciliation
) {
}
