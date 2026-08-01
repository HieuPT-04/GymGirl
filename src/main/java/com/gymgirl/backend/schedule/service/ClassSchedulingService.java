package com.gymgirl.backend.schedule.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.booking.repository.BookingDemandRow;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.schedule.dto.request.CreateClassSessionsRequest;
import com.gymgirl.backend.schedule.dto.response.ClassSessionResponse;
import com.gymgirl.backend.schedule.entity.ClassSession;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import com.gymgirl.backend.schedule.repository.ScheduleWeekRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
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
    private final ClassSessionRepository classSessionRepository;
    private final BookingRepository bookingRepository;
    private final CoachRepository coachRepository;
    private final AccessControlService accessControlService;
    private final AuditLogService auditLogService;
    private final ScheduleWeekLifecycle lifecycle;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    @Transactional
    public List<ClassSessionResponse> createSessions(
            UUID actorId,
            UUID scheduleWeekId,
            CreateClassSessionsRequest request
    ) {
        Instant now = clock.instant();
        ScheduleWeek week = requireSchedulingWeek(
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

        List<ClassSession> sessions = java.util.stream.IntStream
                .range(0, requiredCount)
                .mapToObj(ignored -> new ClassSession(
                        UUID.randomUUID(),
                        week,
                        key.planCode(),
                        key.capacity(),
                        key.startsAt(),
                        now
                ))
                .toList();
        List<ClassSession> saved = classSessionRepository.saveAll(sessions);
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
        ScheduleWeek week = requireSchedulingWeek(
                actorId,
                session.getScheduleWeekId(),
                clock.instant()
        );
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
        session.assignCoach(coachId, clock.instant());
        audit(
                actorId,
                week,
                "CLASS_SESSION_COACH_ASSIGNED",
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

    @Transactional
    public ClassSessionResponse unassignCoach(UUID actorId, UUID classSessionId) {
        ClassSession session = classSessionRepository.findById(classSessionId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.CLASS_SESSION_NOT_FOUND
                ));
        ScheduleWeek week = requireSchedulingWeek(
                actorId,
                session.getScheduleWeekId(),
                clock.instant()
        );
        UUID previousCoachId = session.getCoachId();
        session.unassignCoach(clock.instant());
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
        if (week.getStatus() != ScheduleWeekStatus.SCHEDULING) {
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
