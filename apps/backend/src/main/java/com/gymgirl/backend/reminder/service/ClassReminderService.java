package com.gymgirl.backend.reminder.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.config.properties.SchedulerProperties;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.outbox.entity.OutboxEvent;
import com.gymgirl.backend.outbox.repository.OutboxEventRepository;
import com.gymgirl.backend.schedule.entity.ClassSession;
import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class ClassReminderService {

    private static final DateTimeFormatter REMINDER_TIME_FORMAT =
            DateTimeFormatter.ofPattern("HH:mm");
    private static final List<ClassSessionStatus> REMINDABLE_SESSION_STATUSES =
            List.of(
                    ClassSessionStatus.PUBLISHED,
                    ClassSessionStatus.IN_PROGRESS
            );

    private final ClassSessionRepository classSessionRepository;
    private final BookingRepository bookingRepository;
    private final CoachRepository coachRepository;
    private final CustomerRepository customerRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final SchedulerProperties schedulerProperties;
    private final ObjectMapper objectMapper;

    @Transactional
    public int createDueReminders(Instant now) {
        Instant targetMinute = now
                .plus(
                        schedulerProperties.reminderBeforeMinutes(),
                        ChronoUnit.MINUTES
                )
                .truncatedTo(ChronoUnit.MINUTES);
        List<ClassSession> sessions = classSessionRepository
                .findAllByStatusInAndStartsAtGreaterThanEqualAndStartsAtLessThan(
                        REMINDABLE_SESSION_STATUSES,
                        targetMinute,
                        targetMinute.plus(1, ChronoUnit.MINUTES)
                );
        log.info(
                "[WorkoutReminder] Current time: {} target class minute: {} sessions: {}",
                now,
                targetMinute,
                sessions.size()
        );
        int created = 0;
        for (ClassSession session : sessions) {
            log.info(
                    "[WorkoutReminder] Schedule found: classSessionId={} startsAt={} reminderTime={}",
                    session.getId(),
                    session.getStartsAt(),
                    targetMinute.minus(
                            schedulerProperties.reminderBeforeMinutes(),
                            ChronoUnit.MINUTES
                    )
            );
            created += createCoachReminder(session, now);
            created += createCustomerReminders(session, now);
        }
        return created;
    }

    private int createCoachReminder(ClassSession session, Instant now) {
        String eventKey = "class-reminder:pt:" + session.getId();
        if (outboxEventRepository.existsByEventKey(eventKey)) {
            log.info(
                    "[WorkoutReminder] Reminder already sent: {}",
                    eventKey
            );
            return 0;
        }
        var coach = coachRepository.findById(session.getCoachId())
                .orElseThrow();
        int reminderMinutes = schedulerProperties.reminderBeforeMinutes();
        String classTime = classTime(session.getStartsAt());
        var payload = objectMapper.createObjectNode()
                .put("type", "WORKOUT_REMINDER")
                .put("recipientType", "PT")
                .put("recipientUserId", coach.getUserAccount().getId().toString())
                .put("branchId", session.getBranchId().toString())
                .put("title", "⏰ Sắp đến giờ tập")
                .put(
                        "body",
                        "Bạn có lớp tập lúc " + classTime
                                + ". Còn " + reminderMinutes
                                + " phút nữa, hãy chuẩn bị nhé!"
                )
                .put("targetType", "CLASS_SESSION")
                .put("targetId", session.getId().toString())
                .put("classSessionId", session.getId().toString())
                .put("startsAt", session.getStartsAt().toString());
        outboxEventRepository.save(new OutboxEvent(
                UUID.randomUUID(),
                eventKey,
                "CLASS_REMINDER_PT",
                "ClassSession",
                session.getId(),
                payload,
                now
        ));
        return 1;
    }

    private int createCustomerReminders(ClassSession session, Instant now) {
        int created = 0;
        var bookings = bookingRepository.findAllByClassSessionIdAndStatus(
                session.getId(),
                BookingStatus.ASSIGNED
        );
        for (var booking : bookings) {
            String eventKey = "class-reminder:user:" + booking.getId();
            if (outboxEventRepository.existsByEventKey(eventKey)) {
                log.info(
                        "[WorkoutReminder] Reminder already sent: {}",
                        eventKey
                );
                continue;
            }
            UUID recipientUserId = customerRepository
                    .findUserAccountIdByCustomerId(booking.getCustomerId())
                    .orElseThrow();
            int reminderMinutes = schedulerProperties.reminderBeforeMinutes();
            String classTime = classTime(session.getStartsAt());
            String workoutName = workoutName(session.getPlanCode());
            var payload = objectMapper.createObjectNode()
                    .put("type", "WORKOUT_REMINDER")
                    .put("recipientType", "USER")
                    .put("recipientUserId", recipientUserId.toString())
                    .put("branchId", session.getBranchId().toString())
                    .put("title", "⏰ Sắp đến giờ tập")
                    .put(
                            "body",
                            "Bạn có lịch tập \"" + workoutName + "\" lúc "
                                    + classTime
                                    + ". Còn " + reminderMinutes
                                    + " phút nữa, hãy chuẩn bị nhé!"
                    )
                    .put("targetType", "BOOKING")
                    .put("targetId", booking.getId().toString())
                    .put("bookingId", booking.getId().toString())
                    .put("classSessionId", session.getId().toString())
                    .put("startsAt", session.getStartsAt().toString());
            log.info(
                    "[WorkoutReminder] Sending notification to user: {} bookingId={} startsAt={}",
                    recipientUserId,
                    booking.getId(),
                    session.getStartsAt()
            );
            outboxEventRepository.save(new OutboxEvent(
                    UUID.randomUUID(),
                    eventKey,
                    "CLASS_REMINDER_USER",
                    "Booking",
                    booking.getId(),
                    payload,
                    now
            ));
            created++;
        }
        return created;
    }

    private String workoutName(String planCode) {
        return switch (planCode) {
            case "GROUP_1_TO_5" -> "Gói nhóm 1 PT / tối đa 5 khách";
            case "SMALL_GROUP_1_TO_2" -> "Gói nhóm nhỏ 1 PT / tối đa 2 khách";
            case "PRIVATE_1_TO_1" -> "Gói PT 1-1";
            default -> "Buổi tập";
        };
    }

    private String classTime(Instant startsAt) {
        return REMINDER_TIME_FORMAT
                .withZone(ZoneId.of(schedulerProperties.timezone()))
                .format(startsAt);
    }
}
