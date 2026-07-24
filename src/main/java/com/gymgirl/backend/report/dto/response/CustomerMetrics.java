package com.gymgirl.backend.report.dto.response;

public record CustomerMetrics(
        long newCustomers,
        long repurchasedCustomers,
        long completedCustomers,
        long noShowCustomers
) {
}
