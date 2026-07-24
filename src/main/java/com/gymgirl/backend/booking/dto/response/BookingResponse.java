package com.gymgirl.backend.booking.dto.response;

import com.gymgirl.backend.booking.model.BookingStatus;
import java.time.Instant;
import java.util.UUID;

public record BookingResponse(
        UUID id,
        UUID scheduleWeekId,
        String planCode,
        Instant startsAt,
        Instant endsAt,
        BookingStatus status
) {
}
