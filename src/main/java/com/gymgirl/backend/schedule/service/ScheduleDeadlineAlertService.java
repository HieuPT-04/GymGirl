package com.gymgirl.backend.schedule.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.repository.AdminBranchAccessRepository;
import com.gymgirl.backend.outbox.entity.OutboxEvent;
import com.gymgirl.backend.outbox.repository.OutboxEventRepository;
import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import com.gymgirl.backend.schedule.repository.ScheduleWeekRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ScheduleDeadlineAlertService {

    private static final String EVENT_TYPE =
            "SCHEDULE_PUBLISH_DEADLINE_ALERT";

    private final ScheduleWeekRepository scheduleWeekRepository;
    private final ScheduleWeekService scheduleWeekService;
    private final ScheduleWeekLifecycle lifecycle;
    private final AdminBranchAccessRepository adminBranchAccessRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final ObjectMapper objectMapper;

    @Transactional
    public int createUnpublishedAlerts(Instant now, String alertTime) {
        LocalDate targetWeekStart = lifecycle.currentWeekStart(now)
                .plusWeeks(1);
        int created = 0;
        for (UUID branchId : scheduleWeekRepository.findActiveBranchIds()) {
            var week = scheduleWeekService.resolveWeek(
                    branchId,
                    targetWeekStart,
                    now
            );
            if (week.getStatus() == ScheduleWeekStatus.PUBLISHED) {
                continue;
            }
            for (UUID adminId : adminBranchAccessRepository
                    .findActiveAdminIdsByBranchId(branchId)) {
                String eventKey = eventKey(week.getId(), alertTime, adminId);
                if (outboxEventRepository.existsByEventKey(eventKey)) {
                    continue;
                }
                var payload = objectMapper.createObjectNode()
                        .put("recipientType", "ADMIN")
                        .put("recipientUserId", adminId.toString())
                        .put("branchId", branchId.toString())
                        .put("scheduleWeekId", week.getId().toString())
                        .put("weekStart", week.getWeekStart().toString())
                        .put("alertTime", alertTime)
                        .put("publishDeadline", "22:00");
                outboxEventRepository.save(new OutboxEvent(
                        UUID.randomUUID(),
                        eventKey,
                        EVENT_TYPE,
                        "ScheduleWeek",
                        week.getId(),
                        payload,
                        now
                ));
                created++;
            }
        }
        return created;
    }

    private String eventKey(
            UUID scheduleWeekId,
            String alertTime,
            UUID adminId
    ) {
        return "schedule-publish-alert:"
                + scheduleWeekId
                + ":"
                + alertTime.replace(":", "")
                + ":"
                + adminId;
    }
}
