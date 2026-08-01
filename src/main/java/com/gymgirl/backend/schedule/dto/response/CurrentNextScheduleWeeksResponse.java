package com.gymgirl.backend.schedule.dto.response;

public record CurrentNextScheduleWeeksResponse(
        ScheduleWeekResponse current,
        ScheduleWeekResponse next
) {
}
