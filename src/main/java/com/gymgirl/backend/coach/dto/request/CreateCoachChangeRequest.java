package com.gymgirl.backend.coach.dto.request;

import com.gymgirl.backend.coach.model.CoachChangeRequestType;
import com.gymgirl.backend.coach.model.EmploymentType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public record CreateCoachChangeRequest(
        @NotNull CoachChangeRequestType type,
        EmploymentType targetEmploymentType,
        Instant startsAt,
        Instant endsAt,
        @NotBlank @Size(max = 500) String reason
) {
}
