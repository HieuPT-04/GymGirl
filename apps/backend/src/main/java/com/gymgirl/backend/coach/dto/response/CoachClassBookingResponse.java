package com.gymgirl.backend.coach.dto.response;

import com.gymgirl.backend.booking.model.BookingStatus;
import java.util.UUID;

public record CoachClassBookingResponse(
        UUID id,
        UUID customerId,
        UUID customerPackageId,
        String customerName,
        BookingStatus status
) {
}
