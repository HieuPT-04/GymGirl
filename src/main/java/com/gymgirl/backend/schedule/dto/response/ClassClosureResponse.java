package com.gymgirl.backend.schedule.dto.response;

import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import java.util.UUID;

public record ClassClosureResponse(
        UUID classSessionId,
        ClassSessionStatus status,
        int completedCount,
        int noShowCount
) {
}
