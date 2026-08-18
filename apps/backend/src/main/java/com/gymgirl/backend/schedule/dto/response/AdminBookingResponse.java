package com.gymgirl.backend.schedule.dto.response;

import com.gymgirl.backend.booking.model.BookingStatus;
import java.time.Instant;
import java.util.UUID;

public record AdminBookingResponse(
        UUID id,
        UUID scheduleWeekId,
        UUID customerId,
        UUID customerPackageId,
        UUID branchId,
        UUID classSessionId,
        String planCode,
        int planCapacity,
        Instant startsAt,
        Instant endsAt,
        BookingStatus status
) {
}
