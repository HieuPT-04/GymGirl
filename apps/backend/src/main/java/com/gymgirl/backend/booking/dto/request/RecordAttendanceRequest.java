package com.gymgirl.backend.booking.dto.request;

import com.gymgirl.backend.booking.model.BookingStatus;
import jakarta.validation.constraints.NotNull;

public record RecordAttendanceRequest(@NotNull BookingStatus status) {
}
