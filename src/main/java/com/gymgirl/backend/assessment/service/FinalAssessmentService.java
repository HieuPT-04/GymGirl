package com.gymgirl.backend.assessment.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.assessment.dto.request.ReviewFinalAssessmentRequest;
import com.gymgirl.backend.assessment.dto.request.SubmitFinalAssessmentRequest;
import com.gymgirl.backend.assessment.dto.response.FinalAssessmentResponse;
import com.gymgirl.backend.assessment.dto.response.MeasurementDeltaResponse;
import com.gymgirl.backend.assessment.entity.FinalAssessment;
import com.gymgirl.backend.assessment.model.AssessmentDecision;
import com.gymgirl.backend.assessment.repository.FinalAssessmentRepository;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.model.CoachStatus;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.membership.dto.response.MeasurementResponse;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.mapper.CustomerPackageMapper;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.repository.CustomerPackageRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class FinalAssessmentService {

    private final FinalAssessmentRepository finalAssessmentRepository;
    private final CustomerPackageRepository customerPackageRepository;
    private final CoachRepository coachRepository;
    private final AccessControlService accessControlService;
    private final CustomerPackageMapper customerPackageMapper;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    @Transactional
    public FinalAssessmentResponse assignCoach(
            UUID actorId,
            UUID customerPackageId,
            UUID coachId
    ) {
        CustomerPackage customerPackage = packageForAssessment(
                customerPackageId
        );
        accessControlService.requireAdminBranchAccess(
                actorId,
                customerPackage.getBranchId()
        );
        Coach coach = coachRepository.findById(coachId)
                .filter(item ->
                        item.getStatus() == CoachStatus.ACTIVE
                                && item.getBranchId().equals(
                                customerPackage.getBranchId()
                        ))
                .orElseThrow(() -> new AppException(
                        ErrorCode.RESOURCE_NOT_FOUND
                ));
        Instant now = clock.instant();
        FinalAssessment assessment = finalAssessmentRepository
                .findByCustomerPackageIdForUpdate(customerPackageId)
                .orElseGet(() -> new FinalAssessment(
                        UUID.randomUUID(),
                        customerPackageId,
                        coach.getId(),
                        now
                ));
        try {
            assessment.assign(coach.getId(), now);
        } catch (IllegalStateException exception) {
            throw invalidState(exception);
        }
        finalAssessmentRepository.save(assessment);
        FinalAssessmentResponse response = response(
                assessment,
                customerPackage
        );
        audit(actorId, customerPackage, "FINAL_ASSESSMENT_COACH_ASSIGNED", response);
        return response;
    }

    @Transactional
    public FinalAssessmentResponse submit(
            UUID actorId,
            UUID customerPackageId,
            SubmitFinalAssessmentRequest request
    ) {
        accessControlService.requireRole(actorId, RoleCode.PT);
        Coach coach = coachRepository.findByUserAccountId(actorId)
                .filter(item -> item.getStatus() == CoachStatus.ACTIVE)
                .orElseThrow(() -> new AppException(
                        ErrorCode.RESOURCE_NOT_FOUND
                ));
        CustomerPackage customerPackage = packageForAssessment(
                customerPackageId
        );
        FinalAssessment assessment = finalAssessmentRepository
                .findByCustomerPackageIdForUpdate(customerPackageId)
                .orElse(null);
        requireEligibleCoach(coach, customerPackage, assessment);

        Instant now = clock.instant();
        if (assessment == null) {
            assessment = new FinalAssessment(
                    UUID.randomUUID(),
                    customerPackageId,
                    coach.getId(),
                    now
            );
        }
        try {
            customerPackage.recordFinalMeasurement(
                    measurementValues(request),
                    actorId,
                    now
            );
            assessment.submit(request.comment().trim(), actorId, now);
        } catch (IllegalStateException exception) {
            throw invalidState(exception);
        }
        finalAssessmentRepository.save(assessment);
        FinalAssessmentResponse response = response(
                assessment,
                customerPackage
        );
        audit(actorId, customerPackage, "FINAL_ASSESSMENT_SUBMITTED", response);
        return response;
    }

    @Transactional
    public FinalAssessmentResponse review(
            UUID actorId,
            UUID customerPackageId,
            ReviewFinalAssessmentRequest request
    ) {
        CustomerPackage customerPackage = packageForAssessment(
                customerPackageId
        );
        accessControlService.requireAdminBranchAccess(
                actorId,
                customerPackage.getBranchId()
        );
        FinalAssessment assessment = finalAssessmentRepository
                .findByCustomerPackageIdForUpdate(customerPackageId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.RESOURCE_NOT_FOUND
                ));
        String reason = normalize(request.reason());
        if (request.decision() == AssessmentDecision.REJECT
                && reason == null) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Từ chối đánh giá phải có lý do"
            );
        }
        Instant now = clock.instant();
        try {
            if (request.decision() == AssessmentDecision.APPROVE) {
                assessment.approve(actorId, reason, now);
                customerPackage.approveAssessment(now);
            } else {
                assessment.reject(actorId, reason, now);
            }
        } catch (IllegalStateException exception) {
            throw invalidState(exception);
        }
        FinalAssessmentResponse response = response(
                assessment,
                customerPackage
        );
        audit(
                actorId,
                customerPackage,
                request.decision() == AssessmentDecision.APPROVE
                        ? "FINAL_ASSESSMENT_APPROVED"
                        : "FINAL_ASSESSMENT_REJECTED",
                response
        );
        return response;
    }

    private CustomerPackage packageForAssessment(UUID customerPackageId) {
        CustomerPackage customerPackage = customerPackageRepository
                .findByIdForUpdate(customerPackageId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.RESOURCE_NOT_FOUND
                ));
        if (customerPackage.getStatus()
                != CustomerPackageStatus.AWAITING_ASSESSMENT) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Gói chưa sẵn sàng để đánh giá cuối"
            );
        }
        return customerPackage;
    }

    private void requireEligibleCoach(
            Coach coach,
            CustomerPackage customerPackage,
            FinalAssessment assessment
    ) {
        if (!coach.getBranchId().equals(customerPackage.getBranchId())) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }
        if (assessment != null && assessment.getAssignedCoachId() != null) {
            if (!assessment.getAssignedCoachId().equals(coach.getId())) {
                throw new AppException(ErrorCode.ACCESS_DENIED);
            }
            return;
        }
        if (!coachRepository.isLastSessionCoach(
                coach.getId(),
                customerPackage.getId()
        )) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }
    }

    private CustomerPackage.MeasurementValues measurementValues(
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

    private FinalAssessmentResponse response(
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

    private void audit(
            UUID actorId,
            CustomerPackage customerPackage,
            String action,
            FinalAssessmentResponse response
    ) {
        auditLogService.append(new AuditEvent(
                actorId,
                customerPackage.getBranchId(),
                action,
                "FinalAssessment",
                response.id().toString(),
                null,
                objectMapper.valueToTree(response),
                response.reviewReason()
        ));
    }

    private String normalize(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private AppException invalidState(IllegalStateException exception) {
        return new AppException(
                ErrorCode.INVALID_REQUEST,
                exception.getMessage()
        );
    }
}
