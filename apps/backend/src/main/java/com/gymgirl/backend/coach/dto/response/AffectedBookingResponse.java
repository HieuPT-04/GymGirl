package com.gymgirl.backend.coach.dto.response;

import com.gymgirl.backend.booking.model.BookingStatus;
import java.util.UUID;

public record AffectedBookingResponse(
        UUID id,
        UUID customerId,
        String customerName,
        String planCode,
        BookingStatus status
) {
}
