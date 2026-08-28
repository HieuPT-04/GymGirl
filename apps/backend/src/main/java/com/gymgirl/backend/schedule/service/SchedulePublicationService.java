package com.gymgirl.backend.schedule.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.branch.entity.BranchOperationSettings;
import com.gymgirl.backend.branch.repository.BranchOperationSettingsRepository;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.repository.BookingDemandRow;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.outbox.entity.OutboxEvent;
import com.gymgirl.backend.outbox.repository.OutboxEventRepository;
import com.gymgirl.backend.notification.service.UserNotificationService;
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
import java.time.LocalDate;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SchedulePublicationService {

    private final ScheduleWeekRepository scheduleWeekRepository;
    private final ClassSessionRepository classSessionRepository;
    private final SchedulePublishRequestRepository publishRequestRepository;
    private final BookingRepository bookingRepository;
    private final CoachRepository coachRepository;
    private final CustomerRepository customerRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final UserNotificationService notificationService;
    private final AccessControlService accessControlService;
    private final AuditLogService auditLogService;
    private final ScheduleWeekLifecycle lifecycle;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final BranchOperationSettingsRepository operationSettingsRepository;

    @Transactional
    public PublishScheduleResponse publish(
            UUID actorId,
            UUID scheduleWeekId,
            String idempotencyKey
    ) {
        String normalizedKey = idempotencyKey.trim();
        Instant now = clock.instant();
        ScheduleWeek week = scheduleWeekRepository.findByIdForUpdate(scheduleWeekId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.SCHEDULE_WEEK_NOT_FOUND
                ));
        accessControlService.requireAdminBranchAccess(actorId, week.getBranchId());

        if (publishRequestRepository
                .findByScheduleWeekIdAndIdempotencyKey(scheduleWeekId, normalizedKey)
                .isPresent()) {
            return response(week);
        }

        BranchOperationSettings operationSettings = operationSettingsRepository.findById(week.getBranchId())
                .orElseGet(() -> new BranchOperationSettings(week.getBranchId()));
        week.synchronize(
                lifecycle.resolve(week.getWeekStart(), week.getStatus(), now),
                now
        );
        if (!canPublishWeek(week, operationSettings)
                || !isPublishWindow(operationSettings, week, now)) {
            throw new AppException(ErrorCode.SCHEDULE_PUBLISH_WINDOW_CLOSED);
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
        PublishScheduleResponse response = response(week);
        savePublishedEvent(week, response, now);
        notifyAssignedCustomers(week);
        auditLogService.append(new AuditEvent(
                actorId,
                week.getBranchId(),
                "SCHEDULE_WEEK_PUBLISHED",
                "ScheduleWeek",
                scheduleWeekId.toString(),
                null,
                objectMapper.valueToTree(response),
                null
        ));
        return response;
    }

    private boolean canPublishWeek(ScheduleWeek week, BranchOperationSettings settings) {
        return week.getStatus() == ScheduleWeekStatus.SCHEDULING
                || (settings.isPublishAnytime()
                && week.getStatus() == ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN);
    }

    private boolean isPublishWindow(BranchOperationSettings settings, ScheduleWeek week, Instant now) {
        if (settings.isPublishAnytime()) {
            return true;
        }
        LocalDate publishDate = week.getWeekStart().plusDays(settings.getPublishDayOffset());
        Instant opensAt = lifecycle.at(publishDate, settings.getPublishStartTime());
        Instant closesAt = lifecycle.at(publishDate, settings.getPublishEndTime());
        return !now.isBefore(opensAt) && now.isBefore(closesAt);
    }

    private void notifyAssignedCustomers(ScheduleWeek week) {
        bookingRepository
                .findAllByScheduleWeekIdOrderByStartsAtAscCreatedAtAsc(
                        week.getId()
                )
                .stream()
                .filter(booking -> booking.getStatus() == BookingStatus.ASSIGNED)
                .forEach(booking -> customerRepository
                        .findUserAccountIdByCustomerId(booking.getCustomerId())
                        .ifPresent(userAccountId -> notificationService.create(
                                userAccountId,
                                week.getBranchId(),
                                "BOOKING_ASSIGNED",
                                "Lịch tập đã được xác nhận",
                                "Phòng gym đã phân PT cho buổi tập của bạn.",
                                "Booking",
                                booking.getId().toString()
                        )));
    }

    private void validateSessionsMatchDemand(
            ScheduleWeek week,
            List<ClassSession> sessions
    ) {
        if (sessions.isEmpty()) {
            throw new AppException(ErrorCode.CLASS_SESSION_NOT_CREATED);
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
            validateCoach(session, coachSlots);
            actual.merge(DemandKey.from(session), 1, Integer::sum);
        }
        if (!actual.equals(required)) {
            throw new AppException(ErrorCode.CLASS_SESSION_COUNT_MISMATCH);
        }
    }

    private void validateCoach(ClassSession session, Set<String> coachSlots) {
        if (session.getCoachId() == null) {
            throw new AppException(ErrorCode.CLASS_SESSION_COACH_REQUIRED);
        }
        String coachSlot = session.getCoachId() + ":" + session.getStartsAt();
        if (!coachSlots.add(coachSlot)
                || !coachRepository.isAvailableForSlot(
                        session.getCoachId(),
                        session.getBranchId(),
                        session.getStartsAt(),
                        session.getEndsAt()
                )) {
            throw new AppException(ErrorCode.CLASS_SESSION_COACH_UNAVAILABLE);
        }
    }

    private void assignBookings(
            ScheduleWeek week,
            List<ClassSession> sessions,
            Instant now
    ) {
        Map<DemandKey, List<ClassSession>> sessionsByDemand = sessions.stream()
                .collect(java.util.stream.Collectors.groupingBy(DemandKey::from));
        for (Map.Entry<DemandKey, List<ClassSession>> entry
                : sessionsByDemand.entrySet()) {
            assignBookings(week, entry.getKey(), entry.getValue(), now);
        }
    }

    private void assignBookings(
            ScheduleWeek week,
            DemandKey key,
            List<ClassSession> sessions,
            Instant now
    ) {
        List<Booking> bookings = bookingRepository
                .findAllByScheduleWeekIdAndStartsAtAndPlanCodeAndPlanCapacityAndStatusOrderByCreatedAtAsc(
                        week.getId(),
                        key.startsAt(),
                        key.planCode(),
                        key.capacity(),
                        BookingStatus.REGISTERED
                );
        int bookingIndex = 0;
        for (ClassSession session : sessions) {
            int assigned = 0;
            while (assigned < session.getCapacity()
                    && bookingIndex < bookings.size()) {
                bookings.get(bookingIndex++).assignTo(session.getId(), now);
                assigned++;
            }
        }
        if (bookingIndex != bookings.size()) {
            throw new AppException(
                    ErrorCode.CLASS_SESSION_CAPACITY_INSUFFICIENT
            );
        }
    }

    private List<BookingDemandRow> demandRows(ScheduleWeek week) {
        return bookingRepository.summarizeDemand(
                week.getId(),
                week.getBranchId()
        );
    }

    private PublishScheduleResponse response(ScheduleWeek week) {
        List<ClassSession> sessions =
                classSessionRepository.findAllByScheduleWeekIdOrderByStartsAtAscPlanCodeAsc(
                        week.getId()
                );
        int assignedBookingCount = sessions.stream()
                .mapToInt(session -> Math.toIntExact(
                        bookingRepository.countOccupyingByClassSessionId(
                                session.getId()
                        )
                ))
                .sum();
        return new PublishScheduleResponse(
                week.getId(),
                week.getStatus(),
                week.getPublishedAt(),
                sessions.size(),
                assignedBookingCount
        );
    }

    private void savePublishedEvent(
            ScheduleWeek week,
            PublishScheduleResponse response,
            Instant now
    ) {
        ObjectNode payload = objectMapper.createObjectNode()
                .put("scheduleWeekId", week.getId().toString())
                .put("branchId", week.getBranchId().toString())
                .put("weekStart", week.getWeekStart().toString())
                .put("sessionCount", response.sessionCount())
                .put("assignedBookingCount", response.assignedBookingCount());
        outboxEventRepository.save(new OutboxEvent(
                UUID.randomUUID(),
                "schedule-published:" + week.getId(),
                "SCHEDULE_PUBLISHED",
                "ScheduleWeek",
                week.getId(),
                payload,
                now
        ));
    }

    private int ceilingDivide(int value, int divisor) {
        return (value + divisor - 1) / divisor;
    }

    private record DemandKey(Instant startsAt, String planCode, int capacity) {

        private static DemandKey from(BookingDemandRow row) {
            return new DemandKey(
                    row.getStartsAt(),
                    row.getPlanCode(),
                    row.getPlanCapacity()
            );
        }

        private static DemandKey from(ClassSession session) {
            return new DemandKey(
                    session.getStartsAt(),
                    session.getPlanCode(),
                    session.getCapacity()
            );
        }
    }
}
