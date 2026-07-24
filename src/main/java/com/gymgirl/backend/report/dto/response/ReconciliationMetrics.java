package com.gymgirl.backend.report.dto.response;

public record ReconciliationMetrics(
        long paymentRevenueVnd,
        long packageRevenueVnd,
        boolean revenueMatches,
        long completedBookings,
        long appliedLedgers,
        boolean progressMatches
) {
}
