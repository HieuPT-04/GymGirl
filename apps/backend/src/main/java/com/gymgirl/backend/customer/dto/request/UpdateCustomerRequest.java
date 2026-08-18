package com.gymgirl.backend.customer.dto.request;

import com.gymgirl.backend.customer.model.CustomerStatus;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record UpdateCustomerRequest(
        String phone,
        @Size(max = 150) String fullName,
        @Past LocalDate dateOfBirth,
        @Size(max = 255) String address,
        @Size(max = 1000) String medicalConditions,
        @Size(max = 1000) String injuryHistory,
        @Size(max = 2000) String healthNote,
        CustomerStatus status,
        @Size(max = 500) String reason
) {
}
