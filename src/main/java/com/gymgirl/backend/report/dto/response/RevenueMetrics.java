package com.gymgirl.backend.report.dto.response;

public record RevenueMetrics(
        long totalRevenueVnd,
        long cashRevenueVnd,
        long bankTransferRevenueVnd,
        long paymentCount,
        long newPackageCount
) {
}
