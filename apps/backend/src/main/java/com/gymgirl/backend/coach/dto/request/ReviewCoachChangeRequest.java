package com.gymgirl.backend.coach.dto.request;

import com.gymgirl.backend.coach.model.CoachChangeRequestStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ReviewCoachChangeRequest(
        @NotNull CoachChangeRequestStatus decision,
        @NotBlank @Size(max = 500) String reason
) {
}
