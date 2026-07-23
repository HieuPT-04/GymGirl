package com.gymgirl.backend.customer.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;

public record CreateCustomerRequest(
        @NotNull UUID branchId,
        @NotBlank String phone,
        @NotBlank @Size(max = 150) String fullName,
        @Past LocalDate dateOfBirth,
        @Size(max = 255) String address,
        @Size(max = 1000) String medicalConditions,
        @Size(max = 1000) String injuryHistory,
        @Size(max = 2000) String healthNote
) {
}
