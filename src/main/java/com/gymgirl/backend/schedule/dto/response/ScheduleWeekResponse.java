package com.gymgirl.backend.schedule.dto.response;

import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ScheduleWeekResponse(
        UUID id,
        UUID branchId,
        LocalDate weekStart,
        LocalDate weekEnd,
        ScheduleWeekStatus status,
        Instant ptAvailabilityOpensAt,
        Instant ptAvailabilityClosesAt,
        Instant customerBookingOpensAt,
        Instant customerBookingClosesAt,
        Instant publishedAt
) {
}
