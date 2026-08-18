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
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ClassReminderService {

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
        int created = 0;
        for (ClassSession session : sessions) {
            created += createCoachReminder(session, now);
            created += createCustomerReminders(session, now);
        }
        return created;
    }

    private int createCoachReminder(ClassSession session, Instant now) {
        String eventKey = "class-reminder:pt:" + session.getId();
        if (outboxEventRepository.existsByEventKey(eventKey)) {
            return 0;
        }
        var coach = coachRepository.findById(session.getCoachId())
                .orElseThrow();
        var payload = objectMapper.createObjectNode()
                .put("recipientType", "PT")
                .put("recipientUserId", coach.getUserAccount().getId().toString())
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
                continue;
            }
            UUID recipientUserId = customerRepository
                    .findUserAccountIdByCustomerId(booking.getCustomerId())
                    .orElseThrow();
            var payload = objectMapper.createObjectNode()
                    .put("recipientType", "USER")
                    .put("recipientUserId", recipientUserId.toString())
                    .put("bookingId", booking.getId().toString())
                    .put("classSessionId", session.getId().toString())
                    .put("startsAt", session.getStartsAt().toString());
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
}
