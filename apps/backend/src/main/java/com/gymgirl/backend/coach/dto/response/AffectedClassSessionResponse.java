package com.gymgirl.backend.coach.dto.response;

import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AffectedClassSessionResponse(
        UUID id,
        UUID scheduleWeekId,
        String planCode,
        int capacity,
        Instant startsAt,
        Instant endsAt,
        ClassSessionStatus status,
        List<AffectedBookingResponse> bookings
) {
}
