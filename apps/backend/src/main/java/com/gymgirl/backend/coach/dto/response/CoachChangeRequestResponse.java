package com.gymgirl.backend.coach.dto.response;

import com.gymgirl.backend.coach.model.CoachChangeRequestStatus;
import com.gymgirl.backend.coach.model.CoachChangeRequestType;
import com.gymgirl.backend.coach.model.EmploymentType;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record CoachChangeRequestResponse(
        UUID id,
        UUID coachId,
        String coachName,
        UUID branchId,
        CoachChangeRequestType type,
        EmploymentType targetEmploymentType,
        Instant startsAt,
        Instant endsAt,
        String reason,
        CoachChangeRequestStatus status,
        UUID reviewedBy,
        Instant reviewedAt,
        String reviewReason,
        Instant createdAt,
        List<AffectedClassSessionResponse> affectedSessions
) {
}
