package com.gymgirl.backend.booking.dto.response;

import com.gymgirl.backend.booking.model.BookingStatus;
import java.time.Instant;
import java.util.UUID;

public record BookingResponse(
        UUID id,
        UUID scheduleWeekId,
        UUID customerPackageId,
        UUID classSessionId,
        UUID coachId,
        String coachName,
        String planCode,
        Instant startsAt,
        Instant endsAt,
        BookingStatus status
) {
}
