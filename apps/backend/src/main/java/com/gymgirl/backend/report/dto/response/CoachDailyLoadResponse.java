package com.gymgirl.backend.report.dto.response;

import java.time.LocalDate;
import java.util.UUID;

public record CoachDailyLoadResponse(
        LocalDate date,
        UUID coachId,
        String coachName,
        long classCount,
        long customerCount
) {
}
