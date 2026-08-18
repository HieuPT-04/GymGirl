package com.gymgirl.backend.schedule.dto.response;

import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import com.gymgirl.backend.schedule.model.ScheduleWeekTab;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record CustomerScheduleResponse(
        UUID scheduleWeekId,
        ScheduleWeekTab week,
        LocalDate weekStart,
        ScheduleWeekStatus status,
        String planCode,
        List<CustomerScheduleSlotResponse> slots
) {
}
