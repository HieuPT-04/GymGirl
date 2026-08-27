package com.gymgirl.backend.retention.dto;

public record RetentionKpiResponse(
        int retentionRate,
        int atRiskCustomers,
        int expiringSoon,
        int renewedThisMonth,
        int churned
) {
}
