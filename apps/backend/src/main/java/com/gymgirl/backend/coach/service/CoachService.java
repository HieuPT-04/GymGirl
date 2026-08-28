package com.gymgirl.backend.coach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.auth.entity.Role;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.repository.RoleRepository;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import com.gymgirl.backend.branch.entity.BranchOperationSettings;
import com.gymgirl.backend.branch.repository.BranchOperationSettingsRepository;
import com.gymgirl.backend.coach.dto.request.CreateCoachAvailabilityRequest;
import com.gymgirl.backend.coach.dto.request.CreateCoachLeaveRequest;
import com.gymgirl.backend.coach.dto.request.CreateCoachRequest;
import com.gymgirl.backend.coach.dto.request.UpdateCoachRequest;
import com.gymgirl.backend.coach.dto.request.UpdateCoachAvailabilityRequest;
import com.gymgirl.backend.coach.dto.response.CoachResponse;
import com.gymgirl.backend.coach.dto.response.CoachTimeRangeResponse;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.entity.CoachAvailability;
import com.gymgirl.backend.coach.entity.CoachLeave;
import com.gymgirl.backend.coach.mapper.CoachMapper;
import com.gymgirl.backend.coach.repository.CoachAvailabilityRepository;
import com.gymgirl.backend.coach.repository.CoachLeaveRepository;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.common.util.PhoneNormalizer;
import com.gymgirl.backend.config.properties.BookingProperties;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.room.services.AdminDirectChatService;
import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import com.gymgirl.backend.schedule.service.ScheduleWeekLifecycle;
import com.gymgirl.backend.schedule.service.ScheduleWeekService;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CoachService {

    private final CoachRepository coachRepository;
    private final CoachAvailabilityRepository availabilityRepository;
    private final CoachLeaveRepository leaveRepository;
    private final UserAccountRepository userAccountRepository;
    private final RoleRepository roleRepository;
    private final AccessControlService accessControlService;
    private final ScheduleWeekService scheduleWeekService;
    private final ClassSessionRepository classSessionRepository;
    private final CoachMapper coachMapper;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final AdminDirectChatService adminDirectChatService;
    private final BookingProperties bookingProperties;
    private final BranchOperationSettingsRepository operationSettingsRepository;

    @Transactional
    public CoachResponse create(UUID actorId, CreateCoachRequest request) {
        accessControlService.requireAdminBranchAccess(actorId, request.branchId());
        String phone = PhoneNormalizer.normalizeVietnamesePhone(request.phone());
        if (userAccountRepository.existsByNormalizedPhone(phone)) {
            throw new AppException(ErrorCode.PHONE_ALREADY_REGISTERED);
        }
        Role role = roleRepository.findByCode(RoleCode.PT.name())
                .orElseThrow(() -> new IllegalStateException("PT role is not configured"));
        UserAccount account = new UserAccount(UUID.randomUUID(), phone, role);
        account = userAccountRepository.save(account);
        Instant now = clock.instant();
        Coach coach = coachRepository.save(new Coach(
                UUID.randomUUID(),
                account,
                request.branchId(),
                request.fullName().trim(),
                request.employmentType(),
                now
        ));
        adminDirectChatService.ensureDefaultAdminRooms(account.getId());
        CoachResponse response = coachMapper.toResponse(coach);
        audit(actorId, coach, "COACH_CREATED", response);
        return response;
    }

    @Transactional(readOnly = true)
    public List<CoachResponse> list(UUID actorId, UUID branchId) {
        accessControlService.requireAdminBranchAccess(actorId, branchId);
        return coachRepository.findAllByBranchIdOrderByFullNameAsc(branchId)
                .stream()
                .map(coachMapper::toResponse)
                .toList();
    }

    @Transactional
    public CoachResponse update(
            UUID actorId,
            UUID coachId,
            UpdateCoachRequest request
    ) {
        Coach coach = coachRepository.findById(coachId)
                .orElseThrow(() -> new AppException(ErrorCode.COACH_NOT_FOUND));
        accessControlService.requireAdminBranchAccess(actorId, coach.getBranchId());
        if (request.fullName() == null
                && request.employmentType() == null
                && request.status() == null) {
            throw new AppException(ErrorCode.COACH_UPDATE_EMPTY);
        }
        if (request.fullName() != null && request.fullName().isBlank()) {
            throw new AppException(ErrorCode.COACH_NAME_REQUIRED);
        }
        coach.update(
                request.fullName() == null ? null : request.fullName().trim(),
                request.employmentType(),
                request.status(),
                clock.instant()
        );
        CoachResponse response = coachMapper.toResponse(coach);
        audit(actorId, coach, "COACH_UPDATED", response);
        return response;
    }

    @Transactional(readOnly = true)
    public CoachResponse me(UUID actorId) {
        accessControlService.requireRole(actorId, RoleCode.PT);
        return coachMapper.toResponse(coachRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.COACH_NOT_FOUND)));
    }

    @Transactional
    public CoachTimeRangeResponse addAvailability(
            UUID actorId,
            UUID coachId,
            CreateCoachAvailabilityRequest request
    ) {
        Coach coach = accessibleCoach(actorId, coachId, true);
        requireValidRange(request.startsAt(), request.endsAt());
        requireInsideOpeningHours(coach.getBranchId(), request.startsAt(), request.endsAt());
        requireAvailabilityWindow(
                actorId,
                coach,
                request.startsAt(),
                request.endsAt(),
                request.overrideReason()
        );
        if (availabilityRepository
                .existsByCoachIdAndStartsAtLessThanAndEndsAtGreaterThan(
                        coachId,
                        request.endsAt(),
                        request.startsAt()
                )) {
            throw new AppException(ErrorCode.COACH_AVAILABILITY_OVERLAP);
        }
        CoachAvailability availability = availabilityRepository.save(
                new CoachAvailability(
                        UUID.randomUUID(),
                        coachId,
                        coach.getBranchId(),
                        request.startsAt(),
                        request.endsAt(),
                        actorId,
                        clock.instant()
                )
        );
        CoachTimeRangeResponse response = coachMapper.toResponse(availability);
        audit(
                actorId,
                coach,
                "COACH_AVAILABILITY_CREATED",
                response,
                normalizedReason(request.overrideReason())
        );
        return response;
    }

    @Transactional
    public CoachTimeRangeResponse addOwnAvailability(
            UUID actorId,
            CreateCoachAvailabilityRequest request
    ) {
        Coach coach = coachRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.COACH_NOT_FOUND));
        return addAvailability(actorId, coach.getId(), request);
    }

    @Transactional
    public CoachTimeRangeResponse updateAvailability(
            UUID actorId,
            UUID availabilityId,
            UpdateCoachAvailabilityRequest request
    ) {
        CoachAvailability availability = availabilityRepository
                .findById(availabilityId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.COACH_AVAILABILITY_NOT_FOUND
                ));
        Coach coach = accessibleCoach(actorId, availability.getCoachId(), true);
        requireValidRange(request.startsAt(), request.endsAt());
        requireInsideOpeningHours(coach.getBranchId(), request.startsAt(), request.endsAt());
        requireAvailabilityWindow(
                actorId,
                coach,
                request.startsAt(),
                request.endsAt(),
                request.overrideReason()
        );
        if (availabilityRepository
                .existsByCoachIdAndIdNotAndStartsAtLessThanAndEndsAtGreaterThan(
                        coach.getId(),
                        availabilityId,
                        request.endsAt(),
                        request.startsAt()
                )) {
            throw new AppException(ErrorCode.COACH_AVAILABILITY_OVERLAP);
        }
        CoachTimeRangeResponse before = coachMapper.toResponse(availability);
        availability.update(
                request.startsAt(),
                request.endsAt(),
                clock.instant()
        );
        CoachTimeRangeResponse response = coachMapper.toResponse(availability);
        auditLogService.append(new AuditEvent(
                actorId,
                coach.getBranchId(),
                "COACH_AVAILABILITY_UPDATED",
                "CoachAvailability",
                availabilityId.toString(),
                objectMapper.valueToTree(before),
                objectMapper.valueToTree(response),
                normalizedReason(request.overrideReason())
        ));
        return response;
    }

    @Transactional
    public void deleteAvailability(UUID actorId, UUID availabilityId) {
        CoachAvailability availability = availabilityRepository
                .findById(availabilityId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.COACH_AVAILABILITY_NOT_FOUND
                ));
        Coach coach = accessibleCoach(actorId, availability.getCoachId(), true);
        requireAvailabilityWindow(
                actorId,
                coach,
                availability.getStartsAt(),
                availability.getEndsAt(),
                null
        );
        if (classSessionRepository
                .existsByCoachIdAndStatusInAndStartsAtLessThanAndEndsAtGreaterThan(
                        coach.getId(),
                        List.of(
                                ClassSessionStatus.DRAFT,
                                ClassSessionStatus.PUBLISHED,
                                ClassSessionStatus.IN_PROGRESS
                        ),
                        availability.getEndsAt(),
                        availability.getStartsAt()
                )) {
            throw new AppException(
                    ErrorCode.COACH_AVAILABILITY_HAS_ASSIGNED_CLASSES
            );
        }
        CoachTimeRangeResponse before = coachMapper.toResponse(availability);
        availabilityRepository.delete(availability);
        auditLogService.append(new AuditEvent(
                actorId,
                coach.getBranchId(),
                "COACH_AVAILABILITY_DELETED",
                "CoachAvailability",
                availabilityId.toString(),
                objectMapper.valueToTree(before),
                null,
                null
        ));
    }

    @Transactional
    public CoachTimeRangeResponse addLeave(
            UUID actorId,
            UUID coachId,
            CreateCoachLeaveRequest request
    ) {
        Coach coach = accessibleCoach(actorId, coachId, false);
        requireValidRange(request.startsAt(), request.endsAt());
        if (leaveRepository.existsByCoachIdAndStartsAtLessThanAndEndsAtGreaterThan(
                coachId,
                request.endsAt(),
                request.startsAt()
        )) {
            throw new AppException(ErrorCode.COACH_LEAVE_OVERLAP);
        }
        CoachLeave leave = leaveRepository.save(new CoachLeave(
                UUID.randomUUID(),
                coachId,
                coach.getBranchId(),
                request.startsAt(),
                request.endsAt(),
                request.reason().trim(),
                actorId,
                clock.instant()
        ));
        CoachTimeRangeResponse response = coachMapper.toResponse(leave);
        audit(actorId, coach, "COACH_LEAVE_CREATED", response);
        return response;
    }

    @Transactional(readOnly = true)
    public List<CoachTimeRangeResponse> schedule(
            UUID actorId,
            UUID coachId,
            Instant from,
            Instant to
    ) {
        accessibleCoach(actorId, coachId, true);
        requireValidRange(from, to);
        List<CoachTimeRangeResponse> result = new java.util.ArrayList<>();
        availabilityRepository
                .findAllByCoachIdAndStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAsc(
                        coachId,
                        to,
                        from
                )
                .stream()
                .map(coachMapper::toResponse)
                .forEach(result::add);
        leaveRepository
                .findAllByCoachIdAndStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAsc(
                        coachId,
                        to,
                        from
                )
                .stream()
                .map(coachMapper::toResponse)
                .forEach(result::add);
        result.sort(Comparator.comparing(CoachTimeRangeResponse::startsAt));
        return result;
    }

    private Coach accessibleCoach(UUID actorId, UUID coachId, boolean allowSelf) {
        Coach coach = coachRepository.findById(coachId)
                .orElseThrow(() -> new AppException(ErrorCode.COACH_NOT_FOUND));
        if (allowSelf && coach.getUserAccount().getId().equals(actorId)) {
            accessControlService.requireRole(actorId, RoleCode.PT);
        } else {
            accessControlService.requireAdminBranchAccess(actorId, coach.getBranchId());
        }
        return coach;
    }

    private void requireValidRange(Instant startsAt, Instant endsAt) {
        if (!startsAt.isBefore(endsAt)) {
            throw new AppException(ErrorCode.INVALID_TIME_RANGE);
        }
    }

    private void requireAvailabilityWindow(
            UUID actorId,
            Coach coach,
            Instant startsAt,
            Instant endsAt,
            String overrideReason
    ) {
        boolean self = coach.getUserAccount().getId().equals(actorId);
        boolean open = scheduleWeekService.isPtAvailabilityOpen(
                coach.getBranchId(),
                startsAt,
                endsAt,
                clock.instant()
        );
        if (self && !open) {
            throw new AppException(ErrorCode.COACH_AVAILABILITY_WINDOW_CLOSED);
        }
        if (!self && !open && normalizedReason(overrideReason) == null) {
            throw new AppException(
                    ErrorCode.COACH_AVAILABILITY_OVERRIDE_REASON_REQUIRED
            );
        }
    }

    private void requireInsideOpeningHours(UUID branchId, Instant startsAt, Instant endsAt) {
        BranchOperationSettings operationSettings = operationSettingsRepository.findById(branchId)
                .orElseGet(() -> new BranchOperationSettings(branchId));
        LocalTime openingStart = operationSettings.effectiveOpeningStart(
                bookingProperties.openingStart(),
                bookingProperties.openingEnd()
        );
        LocalTime openingEnd = operationSettings.effectiveOpeningEnd(
                bookingProperties.openingStart(),
                bookingProperties.openingEnd()
        );
        ZonedDateTime localStart = startsAt.atZone(ScheduleWeekLifecycle.BUSINESS_ZONE);
        ZonedDateTime localEnd = endsAt.atZone(ScheduleWeekLifecycle.BUSINESS_ZONE);
        if (!localStart.toLocalDate().equals(localEnd.toLocalDate())
                || localStart.getMinute() != 0
                || localEnd.getMinute() != 0
                || localStart.toLocalTime().isBefore(openingStart)
                || localEnd.toLocalTime().isAfter(openingEnd)) {
            throw new AppException(ErrorCode.INVALID_TIME_RANGE);
        }
    }

    private void audit(UUID actorId, Coach coach, String action, Object state) {
        audit(actorId, coach, action, state, null);
    }

    private void audit(
            UUID actorId,
            Coach coach,
            String action,
            Object state,
            String reason
    ) {
        auditLogService.append(new AuditEvent(
                actorId,
                coach.getBranchId(),
                action,
                "Coach",
                coach.getId().toString(),
                null,
                objectMapper.valueToTree(state),
                reason
        ));
    }

    private String normalizedReason(String reason) {
        return reason == null || reason.isBlank() ? null : reason.trim();
    }
}
