package com.gymgirl.backend.assessment.dto.request;

import com.gymgirl.backend.assessment.model.AssessmentDecision;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ReviewFinalAssessmentRequest(
        @NotNull AssessmentDecision decision,
        @Size(max = 1000) String reason
) {
}
