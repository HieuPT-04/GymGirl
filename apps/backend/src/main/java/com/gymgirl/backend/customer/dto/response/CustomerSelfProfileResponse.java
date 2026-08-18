package com.gymgirl.backend.customer.dto.response;

import com.gymgirl.backend.assessment.dto.response.FinalAssessmentResponse;
import com.gymgirl.backend.membership.dto.response.CustomerPackageResponse;
import java.util.List;

/**
 * Customer-facing profile returned after OTP authentication.
 * This keeps the mobile client from stitching identity and package data from mocks.
 */
public record CustomerSelfProfileResponse(
        CustomerResponse customer,
        CustomerPackageResponse currentPackage,
        List<CustomerPackageResponse> packageHistory,
        List<FinalAssessmentResponse> finalAssessments
) {
}
