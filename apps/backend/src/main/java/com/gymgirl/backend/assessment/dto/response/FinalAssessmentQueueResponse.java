package com.gymgirl.backend.assessment.dto.response;

import com.gymgirl.backend.membership.dto.response.CustomerPackageResponse;
import java.util.UUID;

public record FinalAssessmentQueueResponse(
        UUID customerId,
        String customerName,
        CustomerPackageResponse customerPackage,
        FinalAssessmentResponse assessment
) {
}
