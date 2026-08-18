package com.gymgirl.backend.coach.dto.request;

import com.gymgirl.backend.coach.model.CoachStatus;
import com.gymgirl.backend.coach.model.EmploymentType;
import jakarta.validation.constraints.Size;

public record UpdateCoachRequest(
        @Size(max = 150) String fullName,
        EmploymentType employmentType,
        CoachStatus status
) {
}
