package com.gymgirl.backend.report.dto;

public record RevenueMetrics(
        long totalRevenueVnd,
        long cashRevenueVnd,
        long bankTransferRevenueVnd,
        long paymentCount,
        long newPackageCount
) {
}
