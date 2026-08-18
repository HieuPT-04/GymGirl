package com.gymgirl.backend.booking.dto.request;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;

public record CreateBookingRequest(
        @NotNull Instant startsAt
) {
}
