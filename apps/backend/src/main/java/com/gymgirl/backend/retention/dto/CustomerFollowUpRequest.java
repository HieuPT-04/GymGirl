package com.gymgirl.backend.retention.dto;

import com.gymgirl.backend.retention.model.FollowUpResult;
import com.gymgirl.backend.retention.model.FollowUpType;
import java.time.Instant;

public record CustomerFollowUpRequest(
        FollowUpType type,
        FollowUpResult result,
        String note,
        Instant nextFollowUpAt
) {
}
