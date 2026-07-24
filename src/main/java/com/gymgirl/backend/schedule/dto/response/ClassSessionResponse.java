package com.gymgirl.backend.schedule.dto.response;

import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import java.time.Instant;
import java.util.UUID;

public record ClassSessionResponse(
        UUID id,
        UUID scheduleWeekId,
        UUID branchId,
        UUID coachId,
        String planCode,
        int capacity,
        Instant startsAt,
        Instant endsAt,
        ClassSessionStatus status,
        long assignedBookingCount
) {
}
