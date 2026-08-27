package com.gymgirl.backend.retention.dto;

import java.util.List;

public record RetentionDashboardResponse(
        RetentionKpiResponse kpis,
        List<RetentionCaseResponse> cases
) {
}
