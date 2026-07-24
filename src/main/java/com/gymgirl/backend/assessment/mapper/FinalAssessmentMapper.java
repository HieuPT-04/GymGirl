package com.gymgirl.backend.assessment.mapper;

import com.gymgirl.backend.assessment.dto.request.SubmitFinalAssessmentRequest;
import com.gymgirl.backend.assessment.dto.response.FinalAssessmentResponse;
import com.gymgirl.backend.assessment.dto.response.MeasurementDeltaResponse;
import com.gymgirl.backend.assessment.entity.FinalAssessment;
import com.gymgirl.backend.membership.dto.response.MeasurementResponse;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.mapper.CustomerPackageMapper;
import java.math.BigDecimal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class FinalAssessmentMapper {

    private final CustomerPackageMapper customerPackageMapper;

    public CustomerPackage.MeasurementValues toMeasurementValues(
            SubmitFinalAssessmentRequest request
    ) {
        return new CustomerPackage.MeasurementValues(
                request.heightCm(),
                request.weightKg(),
                request.bodyFatPercentage(),
                request.muscleMassKg(),
                request.visceralFatLevel(),
                request.bustCm(),
                request.waistCm(),
                request.abdomenCm(),
                request.hipCm(),
                request.thighCm(),
                request.armCm()
        );
    }

    public FinalAssessmentResponse toResponse(
            FinalAssessment assessment,
            CustomerPackage customerPackage
    ) {
        MeasurementResponse initial = customerPackageMapper.toResponse(
                customerPackage.getInitialMeasurement()
        );
        MeasurementResponse finalMeasurement = customerPackage
                .findFinalMeasurement()
                .map(customerPackageMapper::toResponse)
                .orElse(null);
        return new FinalAssessmentResponse(
                assessment.getId(),
                assessment.getCustomerPackageId(),
                assessment.getStatus(),
                assessment.getAssignedCoachId(),
                assessment.getComment(),
                initial,
                finalMeasurement,
                delta(initial, finalMeasurement),
                assessment.getSubmittedBy(),
                assessment.getSubmittedAt(),
                assessment.getReviewedBy(),
                assessment.getReviewedAt(),
                assessment.getReviewReason()
        );
    }

    private MeasurementDeltaResponse delta(
            MeasurementResponse initial,
            MeasurementResponse finalMeasurement
    ) {
        if (finalMeasurement == null) {
            return null;
        }
        return new MeasurementDeltaResponse(
                difference(finalMeasurement.heightCm(), initial.heightCm()),
                difference(finalMeasurement.weightKg(), initial.weightKg()),
                difference(finalMeasurement.bmi(), initial.bmi()),
                difference(
                        finalMeasurement.bodyFatPercentage(),
                        initial.bodyFatPercentage()
                ),
                difference(
                        finalMeasurement.muscleMassKg(),
                        initial.muscleMassKg()
                ),
                difference(
                        finalMeasurement.visceralFatLevel(),
                        initial.visceralFatLevel()
                ),
                difference(finalMeasurement.bustCm(), initial.bustCm()),
                difference(finalMeasurement.waistCm(), initial.waistCm()),
                difference(finalMeasurement.abdomenCm(), initial.abdomenCm()),
                difference(finalMeasurement.hipCm(), initial.hipCm()),
                difference(finalMeasurement.thighCm(), initial.thighCm()),
                difference(finalMeasurement.armCm(), initial.armCm())
        );
    }

    private BigDecimal difference(BigDecimal end, BigDecimal start) {
        return end == null || start == null ? null : end.subtract(start);
    }
}
