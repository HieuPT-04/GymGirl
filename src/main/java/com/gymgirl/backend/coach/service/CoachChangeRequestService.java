package com.gymgirl.backend.coach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.coach.dto.request.CreateCoachChangeRequest;
import com.gymgirl.backend.coach.dto.response.CoachChangeRequestResponse;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.entity.CoachChangeRequest;
import com.gymgirl.backend.coach.entity.CoachLeave;
import com.gymgirl.backend.coach.model.CoachChangeRequestStatus;
import com.gymgirl.backend.coach.model.CoachChangeRequestType;
import com.gymgirl.backend.coach.repository.CoachChangeRequestRepository;
import com.gymgirl.backend.coach.repository.CoachLeaveRepository;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.notification.service.UserNotificationService;
import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CoachChangeRequestService {

    private final CoachChangeRequestRepository requestRepository;
    private final CoachRepository coachRepository;
    private final CoachLeaveRepository leaveRepository;
    private final ClassSessionRepository classSessionRepository;
    private final AccessControlService accessControlService;
    private final AuditLogService auditLogService;
    private final UserNotificationService notificationService;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    @Transactional
    public CoachChangeRequestResponse create(
            UUID actorId,
            CreateCoachChangeRequest request
    ) {
        accessControlService.requireRole(actorId, RoleCode.PT);
        Coach coach = coachRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.COACH_NOT_FOUND));
        validateCreate(coach, request);
        if (requestRepository.existsByCoachIdAndRequestTypeAndStatus(
                coach.getId(),
                request.type(),
                CoachChangeRequestStatus.PENDING
        )) {
            throw new AppException(
                    ErrorCode.COACH_CHANGE_REQUEST_ALREADY_PENDING
            );
        }
        Instant now = clock.instant();
        CoachChangeRequest saved = requestRepository.save(
                new CoachChangeRequest(
                        UUID.randomUUID(),
                        coach.getId(),
                        coach.getBranchId(),
                        request.type(),
                        request.targetEmploymentType(),
                        request.startsAt(),
                        request.endsAt(),
                        request.reason().trim(),
                        now
                )
        );
        CoachChangeRequestResponse response = response(saved, coach);
        audit(actorId, saved, "COACH_CHANGE_REQUEST_CREATED", response);
        return response;
    }

    @Transactional(readOnly = true)
    public List<CoachChangeRequestResponse> mine(UUID actorId) {
        accessControlService.requireRole(actorId, RoleCode.PT);
        Coach coach = coachRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.COACH_NOT_FOUND));
        return requestRepository.findAllByCoachIdOrderByCreatedAtDesc(coach.getId())
                .stream()
                .map(request -> response(request, coach))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CoachChangeRequestResponse> list(
            UUID actorId,
            UUID branchId
    ) {
        accessControlService.requireAdminBranchAccess(actorId, branchId);
        return requestRepository.findAllByBranchIdOrderByCreatedAtDesc(branchId)
                .stream()
                .map(request -> response(
                        request,
                        coachRepository.findById(request.getCoachId())
                                .orElseThrow(() -> new AppException(
                                        ErrorCode.COACH_NOT_FOUND
                                ))
                ))
                .toList();
    }

    @Transactional
    public CoachChangeRequestResponse review(
            UUID actorId,
            UUID requestId,
            CoachChangeRequestStatus decision,
            String reason
    ) {
        if (decision == CoachChangeRequestStatus.PENDING) {
            throw new AppException(ErrorCode.COACH_CHANGE_REQUEST_INVALID);
        }
        CoachChangeRequest request = requestRepository
                .findByIdAndStatus(requestId, CoachChangeRequestStatus.PENDING)
                .orElseThrow(() -> new AppException(
                        ErrorCode.COACH_CHANGE_REQUEST_NOT_FOUND
                ));
        accessControlService.requireAdminBranchAccess(
                actorId,
                request.getBranchId()
        );
        Coach coach = coachRepository.findById(request.getCoachId())
                .orElseThrow(() -> new AppException(ErrorCode.COACH_NOT_FOUND));
        Instant now = clock.instant();
        if (decision == CoachChangeRequestStatus.APPROVED) {
            applyApproved(actorId, request, coach, now);
        }
        try {
            request.review(decision, actorId, reason.trim(), now);
        } catch (IllegalStateException exception) {
            throw new AppException(
                    ErrorCode.COACH_CHANGE_REQUEST_INVALID_STATE
            );
        }
        CoachChangeRequestResponse response = response(request, coach);
        audit(actorId, request, "COACH_CHANGE_REQUEST_REVIEWED", response);
        notificationService.create(
                coach.getUserAccount().getId(),
                coach.getBranchId(),
                "COACH_CHANGE_REQUEST_REVIEWED",
                decision == CoachChangeRequestStatus.APPROVED
                        ? "Yêu cầu PT đã được duyệt"
                        : "Yêu cầu PT bị từ chối",
                request.getRequestType() == CoachChangeRequestType.EMPLOYMENT_TYPE
                        ? "Admin đã phản hồi yêu cầu thay đổi loại PT."
                        : "Admin đã phản hồi yêu cầu xin nghỉ hoặc đổi ca.",
                "CoachChangeRequest",
                request.getId().toString()
        );
        return response;
    }

    private void validateCreate(
            Coach coach,
            CreateCoachChangeRequest request
    ) {
        if (request.type() == CoachChangeRequestType.EMPLOYMENT_TYPE) {
            if (request.targetEmploymentType() == null
                    || request.targetEmploymentType() == coach.getEmploymentType()
                    || request.startsAt() != null
                    || request.endsAt() != null) {
                throw new AppException(ErrorCode.COACH_CHANGE_REQUEST_INVALID);
            }
            return;
        }
        if (request.targetEmploymentType() != null
                || request.startsAt() == null
                || request.endsAt() == null
                || !request.startsAt().isBefore(request.endsAt())) {
            throw new AppException(ErrorCode.COACH_CHANGE_REQUEST_INVALID);
        }
    }

    private void applyApproved(
            UUID actorId,
            CoachChangeRequest request,
            Coach coach,
            Instant now
    ) {
        if (request.getRequestType()
                == CoachChangeRequestType.EMPLOYMENT_TYPE) {
            coach.update(
                    null,
                    request.getTargetEmploymentType(),
                    null,
                    now
            );
            return;
        }
        if (classSessionRepository
                .existsByCoachIdAndStatusInAndStartsAtLessThanAndEndsAtGreaterThan(
                        coach.getId(),
                        EnumSet.of(
                                ClassSessionStatus.DRAFT,
                                ClassSessionStatus.PUBLISHED,
                                ClassSessionStatus.IN_PROGRESS
                        ),
                        request.getEndsAt(),
                        request.getStartsAt()
                )) {
            throw new AppException(
                    ErrorCode.COACH_LEAVE_HAS_ASSIGNED_CLASSES
            );
        }
        if (leaveRepository.existsByCoachIdAndStartsAtLessThanAndEndsAtGreaterThan(
                coach.getId(),
                request.getEndsAt(),
                request.getStartsAt()
        )) {
            throw new AppException(ErrorCode.COACH_LEAVE_OVERLAP);
        }
        leaveRepository.save(new CoachLeave(
                UUID.randomUUID(),
                coach.getId(),
                coach.getBranchId(),
                request.getStartsAt(),
                request.getEndsAt(),
                request.getReason(),
                actorId,
                now
        ));
    }

    private CoachChangeRequestResponse response(
            CoachChangeRequest request,
            Coach coach
    ) {
        return new CoachChangeRequestResponse(
                request.getId(),
                request.getCoachId(),
                coach.getFullName(),
                request.getBranchId(),
                request.getRequestType(),
                request.getTargetEmploymentType(),
                request.getStartsAt(),
                request.getEndsAt(),
                request.getReason(),
                request.getStatus(),
                request.getReviewedBy(),
                request.getReviewedAt(),
                request.getReviewReason(),
                request.getCreatedAt()
        );
    }

    private void audit(
            UUID actorId,
            CoachChangeRequest request,
            String action,
            Object state
    ) {
        auditLogService.append(new AuditEvent(
                actorId,
                request.getBranchId(),
                action,
                "CoachChangeRequest",
                request.getId().toString(),
                null,
                objectMapper.valueToTree(state),
                request.getReviewReason()
        ));
    }
}
