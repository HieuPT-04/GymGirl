package com.gymgirl.backend.report.model;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ReportFilter(
        UUID branchId,
        LocalDate from,
        LocalDate to,
        Instant fromInclusive,
        Instant toExclusive,
        UUID coachId,
        String planCode
) {
}
