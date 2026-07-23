package com.gymgirl.backend.auth.dto.response;

import java.time.Instant;
import java.util.UUID;

public record OtpChallengeResponse(
        UUID challengeId,
        Instant expiresAt,
        Instant resendAvailableAt
) {
}
