package com.gymgirl.backend.schedule.dto.response;

import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import java.time.Instant;
import java.util.UUID;

public record PublishScheduleResponse(
        UUID scheduleWeekId,
        ScheduleWeekStatus status,
        Instant publishedAt,
        int sessionCount,
        int assignedBookingCount
) {
}
