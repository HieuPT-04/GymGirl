package com.gymgirl.backend.assessment.dto.response;

import com.gymgirl.backend.assessment.model.FinalAssessmentStatus;
import com.gymgirl.backend.membership.dto.response.MeasurementResponse;
import java.time.Instant;
import java.util.UUID;

public record FinalAssessmentResponse(
        UUID id,
        UUID customerPackageId,
        FinalAssessmentStatus status,
        UUID assignedCoachId,
        String comment,
        MeasurementResponse initialMeasurement,
        MeasurementResponse finalMeasurement,
        MeasurementDeltaResponse changes,
        UUID submittedBy,
        Instant submittedAt,
        UUID reviewedBy,
        Instant reviewedAt,
        String reviewReason
) {
}
