package com.gymgirl.backend.schedule.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.branch.entity.BranchOperationSettings;
import com.gymgirl.backend.branch.repository.BranchOperationSettingsRepository;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.repository.BookingDemandRow;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.catalog.model.PackagePlanStatus;
import com.gymgirl.backend.catalog.repository.PackagePlanRepository;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.model.EmploymentType;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.config.properties.BookingProperties;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.notification.service.UserNotificationService;
import com.gymgirl.backend.schedule.dto.request.CreateClassSessionsRequest;
import com.gymgirl.backend.schedule.dto.request.CreateSupplementalClassSessionRequest;
import com.gymgirl.backend.schedule.dto.response.ClassSessionResponse;
import com.gymgirl.backend.schedule.entity.ClassSession;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import com.gymgirl.backend.schedule.entity.SupplementalClassCreateRequest;
import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import com.gymgirl.backend.schedule.repository.ScheduleWeekRepository;
import com.gymgirl.backend.schedule.repository.SupplementalClassCreateRequestRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ClassSchedulingService {

    private final ScheduleWeekRepository scheduleWeekRepository;
    private final SupplementalClassCreateRequestRepository supplementalRequestRepository;
    private final ClassSessionRepository classSessionRepository;
    private final BookingRepository bookingRepository;
    private final CoachRepository coachRepository;
    private final CustomerRepository customerRepository;
    private final PackagePlanRepository packagePlanRepository;
    private final AccessControlService accessControlService;
    private final AuditLogService auditLogService;
    private final UserNotificationService notificationService;
    private final ScheduleWeekLifecycle lifecycle;
    private final BookingProperties bookingProperties;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final BranchOperationSettingsRepository operationSettingsRepository;

    @Transactional
    public ClassSessionResponse createSupplementalSession(
            UUID actorId,
            UUID scheduleWeekId,
            CreateSupplementalClassSessionRequest request
    ) {
        return createSupplementalSession(
                actorId,
                scheduleWeekId,
                "internal-" + UUID.randomUUID(),
                request
        );
    }

    @Transactional
    public ClassSessionResponse createSupplementalSession(
            UUID actorId,
            UUID scheduleWeekId,
            String idempotencyKey,
            CreateSupplementalClassSessionRequest request
    ) {
        Instant now = clock.instant();
        ScheduleWeek week = scheduleWeekRepository.findByIdForUpdate(scheduleWeekId)
                .orElseThrow(() -> new AppException(ErrorCode.SCHEDULE_WEEK_NOT_FOUND));
        accessControlService.requireAdminBranchAccess(actorId, week.getBranchId());
        String normalizedKey = idempotencyKey.trim();
        SupplementalClassCreateRequest existing = supplementalRequestRepository
                .findByScheduleWeekIdAndIdempotencyKey(scheduleWeekId, normalizedKey)
                .orElse(null);
        if (existing != null) {
            String requestedPlanCode = request.planCode().trim();
            if (!existing.getStartsAt().equals(request.startsAt())
                    || !existing.getCoachId().equals(request.coachId())
                    || !existing.getPlanCode().equals(requestedPlanCode)) {
                throw new AppException(
                        ErrorCode.SUPPLEMENTAL_CLASS_IDEMPOTENCY_CONFLICT
                );
            }
            return response(classSessionRepository.findById(existing.getClassSessionId())
                    .orElseThrow(() -> new AppException(
                            ErrorCode.CLASS_SESSION_NOT_FOUND
                    )));
        }
        week.synchronize(lifecycle.resolve(week.getWeekStart(), week.getStatus(), now), now);
        if (week.getStatus() != ScheduleWeekStatus.PUBLISHED
                && week.getStatus() != ScheduleWeekStatus.IN_PROGRESS) {
            throw new AppException(ErrorCode.SUPPLEMENTAL_CLASS_WEEK_NOT_OPEN);
        }
        requireSlotInWeek(week, request.startsAt());
        validateSupplementalSlot(week.getBranchId(), request.startsAt(), now);

        String planCode = request.planCode().trim();
        var plan = packagePlanRepository
                .findByCodeAndStatus(planCode, PackagePlanStatus.ACTIVE)
                .orElseThrow(() -> new AppException(
                        ErrorCode.SUPPLEMENTAL_CLASS_PLAN_INVALID
                ));
        if (plan.getCapacity() != request.planCapacity()) {
            throw new AppException(ErrorCode.SUPPLEMENTAL_CLASS_PLAN_INVALID);
        }

        Coach coach = coachRepository.findById(request.coachId())
                .orElseThrow(() -> new AppException(ErrorCode.COACH_NOT_FOUND));
        Instant endsAt = request.startsAt().plus(1, ChronoUnit.HOURS);
        if (!coachRepository.isAvailableForSlot(
                coach.getId(),
                week.getBranchId(),
                request.startsAt(),
                endsAt
        ) || classSessionRepository
                .existsByCoachIdAndStatusInAndStartsAtLessThanAndEndsAtGreaterThan(
                        coach.getId(),
                        EnumSet.of(
                                ClassSessionStatus.DRAFT,
                                ClassSessionStatus.PUBLISHED,
                                ClassSessionStatus.IN_PROGRESS
                        ),
                        endsAt,
                        request.startsAt()
                )) {
            throw new AppException(ErrorCode.COACH_SLOT_UNAVAILABLE);
        }

        Instant dayStartsAt = request.startsAt()
                .atZone(ScheduleWeekLifecycle.BUSINESS_ZONE)
                .toLocalDate()
                .atStartOfDay(ScheduleWeekLifecycle.BUSINESS_ZONE)
                .toInstant();
        long dailyLimit = coach.getEmploymentType() == EmploymentType.FULL_TIME ? 8 : 5;
        if (classSessionRepository
                .countByCoachIdAndStartsAtGreaterThanEqualAndStartsAtLessThan(
                        coach.getId(),
                        dayStartsAt,
                        dayStartsAt.plus(1, ChronoUnit.DAYS)
                ) >= dailyLimit) {
            throw new AppException(ErrorCode.COACH_DAILY_CLASS_LIMIT_REACHED);
        }

        ClassSession session = new ClassSession(
                UUID.randomUUID(),
                week,
                planCode,
                request.planCapacity(),
                request.startsAt(),
                now
        );
        session.assignCoach(coach.getId(), now);
        session.publish(now);
        classSessionRepository.save(session);
        supplementalRequestRepository.save(new SupplementalClassCreateRequest(
                UUID.randomUUID(),
                week.getId(),
                session.getId(),
                normalizedKey,
                request.startsAt(),
                coach.getId(),
                planCode,
                now
        ));

        List<Booking> assignedBookings = bookingRepository
                .findAllByScheduleWeekIdAndStartsAtAndPlanCodeAndPlanCapacityAndStatusOrderByCreatedAtAsc(
                        week.getId(),
                        request.startsAt(),
                        planCode,
                        request.planCapacity(),
                        BookingStatus.REGISTERED
                )
                .stream()
                .limit(request.planCapacity())
                .toList();
        assignedBookings.forEach(booking -> booking.assignTo(session.getId(), now));

        notificationService.create(
                coach.getUserAccount().getId(),
                week.getBranchId(),
                "SUPPLEMENTAL_CLASS_ASSIGNED",
                "Bạn có lớp bổ sung mới",
                "Admin đã phân bạn phụ trách một lớp bổ sung.",
                "ClassSession",
                session.getId().toString()
        );
        assignedBookings.forEach(booking -> customerRepository
                .findUserAccountIdByCustomerId(booking.getCustomerId())
                .ifPresent(userAccountId -> notificationService.create(
                        userAccountId,
                        week.getBranchId(),
                        "BOOKING_ASSIGNED_TO_SUPPLEMENTAL_CLASS",
                        "Lịch tập đã được xác nhận",
                        "Phòng gym đã mở thêm lớp và phân PT cho buổi tập của bạn.",
                        "Booking",
                        booking.getId().toString()
                )));

        auditLogService.append(new AuditEvent(
                actorId,
                week.getBranchId(),
                "SUPPLEMENTAL_CLASS_SESSION_CREATED",
                "ClassSession",
                session.getId().toString(),
                null,
                objectMapper.valueToTree(Map.of(
                        "scheduleWeekId", week.getId().toString(),
                        "startsAt", request.startsAt(),
                        "planCode", planCode,
                        "capacity", request.planCapacity(),
                        "coachId", coach.getId().toString(),
                        "assignedBookingCount", assignedBookings.size()
                )),
                request.reason().trim()
        ));
        return response(session);
    }

    @Transactional
    public List<ClassSessionResponse> createSessions(
            UUID actorId,
            UUID scheduleWeekId,
            CreateClassSessionsRequest request
    ) {
        Instant now = clock.instant();
        ScheduleWeek week = requireCoachAssignmentWeek(
                actorId,
                scheduleWeekId,
                now
        );
        requireSlotInWeek(week, request.startsAt());

        DemandKey key = new DemandKey(
                request.startsAt(),
                request.planCode().trim(),
                request.planCapacity()
        );
        int bookingCount = demandRows(week).stream()
                .filter(row -> key.equals(DemandKey.from(row)))
                .mapToInt(row -> Math.toIntExact(row.getBookingCount()))
                .sum();
        if (bookingCount == 0) {
            throw new AppException(ErrorCode.CLASS_SESSION_DEMAND_NOT_FOUND);
        }
        int requiredCount = ceilingDivide(bookingCount, request.planCapacity());
        if (request.classCount() != requiredCount) {
            throw new AppException(ErrorCode.CLASS_SESSION_COUNT_MISMATCH);
        }
        if (classSessionRepository
                .countByScheduleWeekIdAndStartsAtAndPlanCodeAndCapacity(
                        scheduleWeekId,
                        request.startsAt(),
                        key.planCode(),
                        key.capacity()
                ) > 0) {
            throw new AppException(ErrorCode.CLASS_SESSION_ALREADY_OPENED);
        }

        boolean publishedOperations = week.getStatus() == ScheduleWeekStatus.PUBLISHED
                || week.getStatus() == ScheduleWeekStatus.IN_PROGRESS;
        List<ClassSession> sessions = java.util.stream.IntStream
                .range(0, requiredCount)
                .mapToObj(ignored -> {
                    ClassSession session = new ClassSession(
                            UUID.randomUUID(),
                            week,
                            key.planCode(),
                            key.capacity(),
                            key.startsAt(),
                            now
                    );
                    if (publishedOperations) {
                        session.publish(now);
                    }
                    return session;
                })
                .toList();
        List<ClassSession> saved = classSessionRepository.saveAll(sessions);
        if (publishedOperations) {
            List<Booking> registeredBookings = bookingRepository
                    .findAllByScheduleWeekIdAndStartsAtAndPlanCodeAndPlanCapacityAndStatusOrderByCreatedAtAsc(
                            week.getId(),
                            key.startsAt(),
                            key.planCode(),
                            key.capacity(),
                            BookingStatus.REGISTERED
                    );
            int bookingIndex = 0;
            for (ClassSession session : saved) {
                for (int slot = 0; slot < session.getCapacity()
                        && bookingIndex < registeredBookings.size(); slot++) {
                    registeredBookings.get(bookingIndex).assignTo(session.getId(), now);
                    bookingIndex++;
                }
            }
        }
        audit(
                actorId,
                week,
                "CLASS_SESSIONS_CREATED",
                scheduleWeekId,
                objectMapper.valueToTree(Map.of(
                        "startsAt", request.startsAt(),
                        "planCode", key.planCode(),
                        "capacity", key.capacity(),
                        "classCount", requiredCount
                ))
        );
        return saved.stream().map(this::response).toList();
    }

    @Transactional
    public ClassSessionResponse assignCoach(
            UUID actorId,
            UUID classSessionId,
            UUID coachId
    ) {
        ClassSession session = classSessionRepository.findById(classSessionId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.CLASS_SESSION_NOT_FOUND
                ));
        Instant now = clock.instant();
        ScheduleWeek week = requireCoachAssignmentWeek(
                actorId,
                session.getScheduleWeekId(),
                now
        );
        if (session.getStatus() == ClassSessionStatus.CLOSED) {
            throw new AppException(ErrorCode.CLASS_SESSION_ALREADY_CLOSED);
        }
        if (!coachRepository.isAvailableForSlot(
                coachId,
                session.getBranchId(),
                session.getStartsAt(),
                session.getEndsAt()
        )) {
            throw new AppException(ErrorCode.COACH_SLOT_UNAVAILABLE);
        }
        if (classSessionRepository
                .existsByCoachIdAndIdNotAndStartsAtLessThanAndEndsAtGreaterThan(
                        coachId,
                        classSessionId,
                        session.getEndsAt(),
                        session.getStartsAt()
                )) {
            throw new AppException(ErrorCode.COACH_SCHEDULE_CONFLICT);
        }
        UUID previousCoachId = session.getCoachId();
        session.assignCoach(coachId, now);
        if (week.getStatus() == ScheduleWeekStatus.PUBLISHED
                || week.getStatus() == ScheduleWeekStatus.IN_PROGRESS) {
            notifyEmergencyCoachChange(week, session, previousCoachId, coachId);
        }
        audit(
                actorId,
                week,
                previousCoachId == null
                        ? "CLASS_SESSION_COACH_ASSIGNED"
                        : "CLASS_SESSION_COACH_REASSIGNED",
                session.getId(),
                objectMapper.valueToTree(Map.of(
                        "previousCoachId",
                        previousCoachId == null ? "" : previousCoachId.toString(),
                        "coachId",
                        coachId.toString()
                ))
        );
        return response(session);
    }

    private ScheduleWeek requireCoachAssignmentWeek(
            UUID actorId,
            UUID scheduleWeekId,
            Instant now
    ) {
        ScheduleWeek week = scheduleWeekRepository.findByIdForUpdate(scheduleWeekId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.SCHEDULE_WEEK_NOT_FOUND
                ));
        accessControlService.requireAdminBranchAccess(actorId, week.getBranchId());
        week.synchronize(
                lifecycle.resolve(week.getWeekStart(), week.getStatus(), now),
                now
        );
        BranchOperationSettings operationSettings = operationSettingsRepository.findById(week.getBranchId())
                .orElseGet(() -> new BranchOperationSettings(week.getBranchId()));
        boolean canSchedule = week.getStatus() == ScheduleWeekStatus.SCHEDULING
                || (operationSettings.isPublishAnytime()
                && week.getStatus() == ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN)
                || week.getStatus() == ScheduleWeekStatus.PUBLISHED
                || week.getStatus() == ScheduleWeekStatus.IN_PROGRESS;
        if (!canSchedule) {
            throw new AppException(ErrorCode.SCHEDULE_WEEK_NOT_READY);
        }
        return week;
    }

    private void notifyEmergencyCoachChange(
            ScheduleWeek week,
            ClassSession session,
            UUID previousCoachId,
            UUID coachId
    ) {
        coachRepository.findById(coachId)
                .ifPresent(coach -> notificationService.create(
                        coach.getUserAccount().getId(),
                        week.getBranchId(),
                        "CLASS_SESSION_EMERGENCY_REASSIGNED",
                        "Bạn có lớp thay thế",
                        "Admin vừa chuyển một lớp đã công bố sang bạn phụ trách.",
                        "ClassSession",
                        session.getId().toString()
                ));
        if (previousCoachId != null && !previousCoachId.equals(coachId)) {
            coachRepository.findById(previousCoachId)
                    .ifPresent(coach -> notificationService.create(
                            coach.getUserAccount().getId(),
                            week.getBranchId(),
                            "CLASS_SESSION_EMERGENCY_UNASSIGNED",
                            "Lớp đã được chuyển PT",
                            "Admin đã chuyển lớp này sang PT thay thế.",
                            "ClassSession",
                            session.getId().toString()
                    ));
        }
        bookingRepository.findAllByClassSessionIdOrderByCreatedAtAsc(session.getId())
                .stream()
                .filter(booking -> booking.getStatus() == BookingStatus.ASSIGNED
                        || booking.getStatus() == BookingStatus.CHECKED_IN)
                .forEach(booking -> customerRepository
                        .findUserAccountIdByCustomerId(booking.getCustomerId())
                        .ifPresent(userAccountId -> notificationService.create(
                                userAccountId,
                                week.getBranchId(),
                                "CLASS_SESSION_COACH_CHANGED",
                                "Lịch tập có cập nhật PT",
                                "Phòng gym đã đổi PT phụ trách buổi tập của bạn.",
                                "Booking",
                                booking.getId().toString()
                        )));
    }

    @Transactional
    public ClassSessionResponse unassignCoach(UUID actorId, UUID classSessionId) {
        ClassSession session = classSessionRepository.findById(classSessionId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.CLASS_SESSION_NOT_FOUND
                ));
        Instant now = clock.instant();
        ScheduleWeek week = requireCoachAssignmentWeek(
                actorId,
                session.getScheduleWeekId(),
                now
        );
        UUID previousCoachId = session.getCoachId();
        session.unassignCoach(now);
        audit(
                actorId,
                week,
                "CLASS_SESSION_COACH_UNASSIGNED",
                session.getId(),
                objectMapper.valueToTree(Map.of(
                        "previousCoachId",
                        previousCoachId == null ? "" : previousCoachId.toString()
                ))
        );
        return response(session);
    }

    private ScheduleWeek requireSchedulingWeek(
            UUID actorId,
            UUID scheduleWeekId,
            Instant now
    ) {
        ScheduleWeek week = scheduleWeekRepository.findByIdForUpdate(scheduleWeekId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.SCHEDULE_WEEK_NOT_FOUND
                ));
        accessControlService.requireAdminBranchAccess(actorId, week.getBranchId());
        week.synchronize(
                lifecycle.resolve(week.getWeekStart(), week.getStatus(), now),
                now
        );
        BranchOperationSettings operationSettings = operationSettingsRepository.findById(week.getBranchId())
                .orElseGet(() -> new BranchOperationSettings(week.getBranchId()));
        boolean canSchedule = week.getStatus() == ScheduleWeekStatus.SCHEDULING
                || (operationSettings.isPublishAnytime()
                && week.getStatus() == ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN);
        if (!canSchedule) {
            throw new AppException(ErrorCode.SCHEDULE_WEEK_NOT_READY);
        }
        return week;
    }

    private List<BookingDemandRow> demandRows(ScheduleWeek week) {
        return bookingRepository.summarizeDemand(
                week.getId(),
                week.getBranchId()
        );
    }

    private void requireSlotInWeek(ScheduleWeek week, Instant startsAt) {
        Instant weekStart = lifecycle.atStartOfDay(week.getWeekStart());
        Instant weekEnd = lifecycle.atStartOfDay(week.getWeekStart().plusWeeks(1));
        Instant endsAt = startsAt.plus(1, ChronoUnit.HOURS);
        if (startsAt.isBefore(weekStart)
                || endsAt.isAfter(weekEnd)) {
            throw new AppException(ErrorCode.CLASS_SESSION_OUTSIDE_WEEK);
        }
    }

    private void validateSupplementalSlot(UUID branchId, Instant startsAt, Instant now) {
        if (!startsAt.isAfter(now)) {
            throw new AppException(ErrorCode.SUPPLEMENTAL_CLASS_SLOT_STARTED);
        }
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
        var local = startsAt.atZone(ScheduleWeekLifecycle.BUSINESS_ZONE);
        if (local.getMinute() != 0
                || local.getSecond() != 0
                || local.getNano() != 0
                || local.toLocalTime().isBefore(openingStart)
                || local.toLocalTime().plusHours(1).isAfter(openingEnd)) {
            throw new AppException(ErrorCode.BOOKING_SLOT_INVALID_TIME);
        }
    }

    private ClassSessionResponse response(ClassSession session) {
        return new ClassSessionResponse(
                session.getId(),
                session.getScheduleWeekId(),
                session.getBranchId(),
                session.getCoachId(),
                session.getPlanCode(),
                session.getCapacity(),
                session.getStartsAt(),
                session.getEndsAt(),
                session.getStatus(),
                bookingRepository.countOccupyingByClassSessionId(session.getId())
        );
    }

    private int ceilingDivide(int value, int divisor) {
        return (value + divisor - 1) / divisor;
    }

    private void audit(
            UUID actorId,
            ScheduleWeek week,
            String action,
            UUID targetId,
            com.fasterxml.jackson.databind.JsonNode state
    ) {
        auditLogService.append(new AuditEvent(
                actorId,
                week.getBranchId(),
                action,
                "ScheduleWeek",
                targetId.toString(),
                null,
                state,
                null
        ));
    }

    private record DemandKey(Instant startsAt, String planCode, int capacity) {

        private static DemandKey from(BookingDemandRow row) {
            return new DemandKey(
                    row.getStartsAt(),
                    row.getPlanCode(),
                    row.getPlanCapacity()
            );
        }
    }
}
