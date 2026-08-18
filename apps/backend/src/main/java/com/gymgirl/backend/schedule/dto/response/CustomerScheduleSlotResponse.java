package com.gymgirl.backend.schedule.dto.response;

import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.schedule.model.CustomerSlotState;
import java.time.Instant;
import java.util.UUID;

public record CustomerScheduleSlotResponse(
        Instant startsAt,
        Instant endsAt,
        UUID bookingId,
        BookingStatus bookingStatus,
        CustomerSlotState state,
        String message,
        Integer remainingCapacity,
        boolean registrationLocked
) {
}
