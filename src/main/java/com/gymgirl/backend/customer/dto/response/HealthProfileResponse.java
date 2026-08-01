package com.gymgirl.backend.customer.dto.response;

public record HealthProfileResponse(
        String medicalConditions,
        String injuryHistory,
        String healthNote
) {
}
