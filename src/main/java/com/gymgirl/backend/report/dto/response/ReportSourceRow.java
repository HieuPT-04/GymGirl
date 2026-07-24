package com.gymgirl.backend.report.dto.response;

import com.gymgirl.backend.report.model.ReportSource;
import java.time.Instant;
import java.util.UUID;

public record ReportSourceRow(
        ReportSource source,
        UUID id,
        Instant occurredAt,
        String status,
        Long amountVnd,
        UUID referenceId
) {
}
