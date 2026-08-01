package com.gymgirl.backend.assessment.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.assessment.dto.request.ReviewFinalAssessmentRequest;
import com.gymgirl.backend.assessment.dto.request.SubmitFinalAssessmentRequest;
import com.gymgirl.backend.assessment.dto.response.FinalAssessmentResponse;
import com.gymgirl.backend.assessment.entity.FinalAssessment;
import com.gymgirl.backend.assessment.mapper.FinalAssessmentMapper;
import com.gymgirl.backend.assessment.model.AssessmentDecision;
import com.gymgirl.backend.assessment.repository.FinalAssessmentRepository;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.model.CoachStatus;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.repository.CustomerPackageRepository;
import com.gymgirl.backend.notification.service.UserNotificationService;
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
    private final CustomerRepository customerRepository;
    private final AccessControlService accessControlService;
    private final FinalAssessmentMapper finalAssessmentMapper;
    private final AuditLogService auditLogService;
    private final UserNotificationService notificationService;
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
                        ErrorCode.COACH_NOT_FOUND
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
            throw invalidState();
        }
        finalAssessmentRepository.save(assessment);
        FinalAssessmentResponse response = finalAssessmentMapper.toResponse(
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
                        ErrorCode.COACH_NOT_FOUND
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
                    finalAssessmentMapper.toMeasurementValues(request),
                    actorId,
                    now
            );
            assessment.submit(request.comment().trim(), actorId, now);
        } catch (IllegalStateException exception) {
            throw invalidState();
        }
        finalAssessmentRepository.save(assessment);
        FinalAssessmentResponse response = finalAssessmentMapper.toResponse(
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
                        ErrorCode.FINAL_ASSESSMENT_NOT_FOUND
                ));
        String reason = normalize(request.reason());
        if (request.decision() == AssessmentDecision.REJECT
                && reason == null) {
            throw new AppException(
                    ErrorCode.FINAL_ASSESSMENT_REJECTION_REASON_REQUIRED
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
            throw invalidState();
        }
        FinalAssessmentResponse response = finalAssessmentMapper.toResponse(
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
        customerRepository.findUserAccountIdByCustomerId(
                customerPackage.getCustomerId()
        ).ifPresent(userAccountId -> notificationService.create(
                userAccountId,
                customerPackage.getBranchId(),
                request.decision() == AssessmentDecision.APPROVE
                        ? "FINAL_ASSESSMENT_APPROVED"
                        : "FINAL_ASSESSMENT_REJECTED",
                request.decision() == AssessmentDecision.APPROVE
                        ? "Kết quả 12 buổi đã sẵn sàng"
                        : "Phiếu cuối gói cần chỉnh sửa",
                request.decision() == AssessmentDecision.APPROVE
                        ? "Admin đã duyệt số đo cuối gói. Bạn có thể xem kết quả trong Tiến trình."
                        : "Admin đã trả phiếu để PT kiểm tra lại.",
                "FinalAssessment",
                response.id().toString()
        ));
        return response;
    }

    private CustomerPackage packageForAssessment(UUID customerPackageId) {
        CustomerPackage customerPackage = customerPackageRepository
                .findByIdForUpdate(customerPackageId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.CUSTOMER_PACKAGE_NOT_FOUND
                ));
        if (customerPackage.getStatus()
                != CustomerPackageStatus.AWAITING_ASSESSMENT) {
            throw new AppException(
                    ErrorCode.CUSTOMER_PACKAGE_NOT_READY_FOR_ASSESSMENT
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
            throw new AppException(ErrorCode.FINAL_ASSESSMENT_ACCESS_DENIED);
        }
        if (assessment != null && assessment.getAssignedCoachId() != null) {
            if (!assessment.getAssignedCoachId().equals(coach.getId())) {
                throw new AppException(
                        ErrorCode.FINAL_ASSESSMENT_ACCESS_DENIED
                );
            }
            return;
        }
        if (!coachRepository.isLastSessionCoach(
                coach.getId(),
                customerPackage.getId()
        )) {
            throw new AppException(ErrorCode.FINAL_ASSESSMENT_ACCESS_DENIED);
        }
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

    private AppException invalidState() {
        return new AppException(ErrorCode.FINAL_ASSESSMENT_INVALID_STATE);
    }
}
