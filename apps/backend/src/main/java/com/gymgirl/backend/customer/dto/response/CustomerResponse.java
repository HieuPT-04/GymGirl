package com.gymgirl.backend.customer.dto.response;

import com.gymgirl.backend.customer.model.CustomerStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record CustomerResponse(
        UUID id,
        UUID userAccountId,
        UUID branchId,
        String phone,
        String fullName,
        LocalDate dateOfBirth,
        String address,
        CustomerStatus status,
        HealthProfileResponse healthProfile,
        Instant createdAt,
        Instant updatedAt
) {
}
