package com.gymgirl.backend.booking.dto.response;

import java.time.Instant;
import java.util.UUID;

public record BookingDemandResponse(
        UUID scheduleWeekId,
        UUID branchId,
        Instant startsAt,
        Instant endsAt,
        String planCode,
        int planCapacity,
        long bookingCount,
        int classCount,
        int projectedSlots,
        int requiredCoachCount,
        int availableCoachCountAtSlot,
        int totalRequiredCoachCountAtSlot,
        int missingCoachCountAtSlot
) {
}
