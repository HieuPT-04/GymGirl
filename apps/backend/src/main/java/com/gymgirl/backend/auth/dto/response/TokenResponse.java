package com.gymgirl.backend.auth.dto.response;

import java.time.Instant;

public record TokenResponse(
        String accessToken,
        String refreshToken,
        String tokenType,
        Instant accessExpiresAt,
        Instant refreshExpiresAt,
        boolean passwordChangeRequired
) {
}
