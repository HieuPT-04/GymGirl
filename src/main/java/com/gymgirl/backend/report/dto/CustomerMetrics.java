package com.gymgirl.backend.report.dto;

public record CustomerMetrics(
        long newCustomers,
        long repurchasedCustomers,
        long completedCustomers,
        long noShowCustomers
) {
}
