package com.gymgirl.backend.assessment.dto.request;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record AssignAssessmentCoachRequest(
        @NotNull UUID coachId
) {
}
