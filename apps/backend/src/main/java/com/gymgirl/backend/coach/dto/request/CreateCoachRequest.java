package com.gymgirl.backend.coach.dto.request;

import com.gymgirl.backend.coach.model.EmploymentType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record CreateCoachRequest(
        @NotNull UUID branchId,
        @NotBlank String phone,
        @NotBlank @Size(max = 150) String fullName,
        @NotNull EmploymentType employmentType
) {
}
