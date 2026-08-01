package com.gymgirl.backend.coach.dto.response;

import com.gymgirl.backend.coach.model.CoachStatus;
import com.gymgirl.backend.coach.model.EmploymentType;
import java.time.Instant;
import java.util.UUID;

public record CoachResponse(
        UUID id,
        UUID userAccountId,
        UUID branchId,
        String phone,
        String fullName,
        EmploymentType employmentType,
        CoachStatus status,
        Instant createdAt
) {
}
