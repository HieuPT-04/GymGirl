package com.gymgirl.backend.schedule.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.repository.BookingDemandRow;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.outbox.entity.OutboxEvent;
import com.gymgirl.backend.outbox.repository.OutboxEventRepository;
import com.gymgirl.backend.schedule.dto.request.CreateClassSessionsRequest;
import com.gymgirl.backend.schedule.dto.response.ClassSessionResponse;
import com.gymgirl.backend.schedule.dto.response.PublishScheduleResponse;
import com.gymgirl.backend.schedule.entity.ClassSession;
import com.gymgirl.backend.schedule.entity.SchedulePublishRequest;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import com.gymgirl.backend.schedule.repository.SchedulePublishRequestRepository;
import com.gymgirl.backend.schedule.repository.ScheduleWeekRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.HashSet;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ClassSchedulingService {

    private static final EnumSet<BookingStatus> OCCUPYING_STATUSES =
            EnumSet.of(
                    BookingStatus.ASSIGNED,
                    BookingStatus.CHECKED_IN,
                    BookingStatus.COMPLETED
            );

    private final ScheduleWeekRepository scheduleWeekRepository;
    private final ClassSessionRepository classSessionRepository;
    private final SchedulePublishRequestRepository publishRequestRepository;
    private final BookingRepository bookingRepository;
    private final CoachRepository coachRepository;
    private final OutboxEventRepository outboxEventRepository;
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
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Không có booking phù hợp để mở lớp"
            );
        }
        int requiredCount = ceilingDivide(bookingCount, request.planCapacity());
        if (request.classCount() != requiredCount) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Cần mở đúng " + requiredCount + " lớp cho nhu cầu hiện tại"
            );
        }
        if (classSessionRepository
                .countByScheduleWeekIdAndStartsAtAndPlanCodeAndCapacity(
                        scheduleWeekId,
                        request.startsAt(),
                        key.planCode(),
                        key.capacity()
                ) > 0) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Các lớp cho khung giờ và gói này đã được mở"
            );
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
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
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
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "PT không rảnh trong ca này"
            );
        }
        if (classSessionRepository
                .existsByCoachIdAndIdNotAndStartsAtLessThanAndEndsAtGreaterThan(
                        coachId,
                        classSessionId,
                        session.getEndsAt(),
                        session.getStartsAt()
                )) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "PT đã được xếp vào lớp trùng giờ"
            );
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
    public PublishScheduleResponse publish(
            UUID actorId,
            UUID scheduleWeekId,
            String idempotencyKey
    ) {
        String normalizedKey = idempotencyKey.trim();
        Instant now = clock.instant();
        ScheduleWeek week = scheduleWeekRepository.findByIdForUpdate(scheduleWeekId)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
        accessControlService.requireAdminBranchAccess(actorId, week.getBranchId());

        if (publishRequestRepository
                .findByScheduleWeekIdAndIdempotencyKey(
                        scheduleWeekId,
                        normalizedKey
                )
                .isPresent()) {
            return publishResponse(week);
        }

        week.synchronize(
                lifecycle.resolve(week.getWeekStart(), week.getStatus(), now),
                now
        );
        if (week.getStatus() != ScheduleWeekStatus.SCHEDULING
                || !lifecycle.isPublishWindow(week.getWeekStart(), now)) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Chỉ được publish từ 18:00 đến 22:00 Chủ nhật"
            );
        }

        List<ClassSession> sessions =
                classSessionRepository.findAllByScheduleWeekIdOrderByStartsAtAscPlanCodeAsc(
                        scheduleWeekId
                );
        validateSessionsMatchDemand(week, sessions);
        assignBookings(week, sessions, now);
        sessions.forEach(session -> session.publish(now));
        week.publish(now);

        publishRequestRepository.save(new SchedulePublishRequest(
                UUID.randomUUID(),
                scheduleWeekId,
                normalizedKey,
                now
        ));
        PublishScheduleResponse response = publishResponse(week);
        ObjectNode payload = objectMapper.createObjectNode()
                .put("scheduleWeekId", scheduleWeekId.toString())
                .put("branchId", week.getBranchId().toString())
                .put("weekStart", week.getWeekStart().toString())
                .put("sessionCount", response.sessionCount())
                .put("assignedBookingCount", response.assignedBookingCount());
        outboxEventRepository.save(new OutboxEvent(
                UUID.randomUUID(),
                "schedule-published:" + scheduleWeekId,
                "SCHEDULE_PUBLISHED",
                "ScheduleWeek",
                scheduleWeekId,
                payload,
                now
        ));
        audit(
                actorId,
                week,
                "SCHEDULE_WEEK_PUBLISHED",
                scheduleWeekId,
                objectMapper.valueToTree(response)
        );
        return response;
    }

    private ScheduleWeek requireSchedulingWeek(
            UUID actorId,
            UUID scheduleWeekId,
            Instant now
    ) {
        ScheduleWeek week = scheduleWeekRepository.findByIdForUpdate(scheduleWeekId)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
        accessControlService.requireAdminBranchAccess(actorId, week.getBranchId());
        week.synchronize(
                lifecycle.resolve(week.getWeekStart(), week.getStatus(), now),
                now
        );
        if (week.getStatus() != ScheduleWeekStatus.SCHEDULING) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Tuần chưa ở bước xếp lịch"
            );
        }
        return week;
    }

    private void validateSessionsMatchDemand(
            ScheduleWeek week,
            List<ClassSession> sessions
    ) {
        if (sessions.isEmpty()) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Chưa mở lớp");
        }
        Map<DemandKey, Integer> required = new HashMap<>();
        for (BookingDemandRow row : demandRows(week)) {
            required.put(
                    DemandKey.from(row),
                    ceilingDivide(
                            Math.toIntExact(row.getBookingCount()),
                            row.getPlanCapacity()
                    )
            );
        }
        Map<DemandKey, Integer> actual = new HashMap<>();
        Set<String> coachSlots = new HashSet<>();
        for (ClassSession session : sessions) {
            if (session.getCoachId() == null) {
                throw new AppException(
                        ErrorCode.INVALID_REQUEST,
                        "Mọi lớp phải có PT trước khi publish"
                );
            }
            DemandKey key = new DemandKey(
                    session.getStartsAt(),
                    session.getPlanCode(),
                    session.getCapacity()
            );
            actual.merge(key, 1, Integer::sum);
            String coachSlot = session.getCoachId() + ":" + session.getStartsAt();
            if (!coachSlots.add(coachSlot)
                    || !coachRepository.isAvailableForSlot(
                            session.getCoachId(),
                            session.getBranchId(),
                            session.getStartsAt(),
                            session.getEndsAt()
                    )) {
                throw new AppException(
                        ErrorCode.INVALID_REQUEST,
                        "Lịch PT bị trùng hoặc PT không còn khả dụng"
                );
            }
        }
        if (!actual.equals(required)) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Số lớp chưa khớp nhu cầu và sức chứa"
            );
        }
    }

    private void assignBookings(
            ScheduleWeek week,
            List<ClassSession> sessions,
            Instant now
    ) {
        Map<DemandKey, List<ClassSession>> sessionsByDemand = sessions.stream()
                .collect(java.util.stream.Collectors.groupingBy(session -> new DemandKey(
                        session.getStartsAt(),
                        session.getPlanCode(),
                        session.getCapacity()
                )));
        for (Map.Entry<DemandKey, List<ClassSession>> entry
                : sessionsByDemand.entrySet()) {
            DemandKey key = entry.getKey();
            List<Booking> bookings = bookingRepository
                    .findAllByScheduleWeekIdAndStartsAtAndPlanCodeAndPlanCapacityAndStatusOrderByCreatedAtAsc(
                            week.getId(),
                            key.startsAt(),
                            key.planCode(),
                            key.capacity(),
                            BookingStatus.REGISTERED
                    );
            int bookingIndex = 0;
            for (ClassSession session : entry.getValue()) {
                int assigned = 0;
                while (assigned < session.getCapacity()
                        && bookingIndex < bookings.size()) {
                    bookings.get(bookingIndex++).assignTo(session.getId(), now);
                    assigned++;
                }
            }
            if (bookingIndex != bookings.size()) {
                throw new AppException(
                        ErrorCode.INVALID_REQUEST,
                        "Không đủ chỗ để xếp toàn bộ booking"
                );
            }
        }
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
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Ca tập phải nằm trong tuần được xếp lịch"
            );
        }
    }

    private PublishScheduleResponse publishResponse(ScheduleWeek week) {
        List<ClassSession> sessions =
                classSessionRepository.findAllByScheduleWeekIdOrderByStartsAtAscPlanCodeAsc(
                        week.getId()
                );
        int assigned = sessions.stream()
                .mapToInt(session -> Math.toIntExact(
                        bookingRepository.countByClassSessionIdAndStatusIn(
                                session.getId(),
                                OCCUPYING_STATUSES
                        )
                ))
                .sum();
        return new PublishScheduleResponse(
                week.getId(),
                week.getStatus(),
                week.getPublishedAt(),
                sessions.size(),
                assigned
        );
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
                bookingRepository.countByClassSessionIdAndStatusIn(
                        session.getId(),
                        OCCUPYING_STATUSES
                )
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
