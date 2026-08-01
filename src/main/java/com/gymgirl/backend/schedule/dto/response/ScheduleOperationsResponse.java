package com.gymgirl.backend.schedule.dto.response;

import java.util.List;

public record ScheduleOperationsResponse(
        ScheduleWeekResponse week,
        List<ClassSessionResponse> sessions,
        List<AdminBookingResponse> bookings
) {
}
