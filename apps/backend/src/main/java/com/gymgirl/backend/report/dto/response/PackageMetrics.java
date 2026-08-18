package com.gymgirl.backend.report.dto.response;

public record PackageMetrics(
        long active,
        long paused,
        long awaitingAssessment,
        long completed,
        long cancelled
) {
}
