package com.gymgirl.backend.auth.mapper;

import com.gymgirl.backend.auth.dto.response.OtpChallengeResponse;
import com.gymgirl.backend.auth.dto.response.TokenResponse;
import com.gymgirl.backend.auth.entity.OtpChallenge;
import com.gymgirl.backend.auth.security.JwtTokenService.IssuedAccessToken;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import static org.assertj.core.api.Assertions.assertThat;

class AuthMapperTest {

    private static final Instant NOW = Instant.parse("2026-07-23T10:00:00Z");

    private final AuthMapper mapper = Mappers.getMapper(AuthMapper.class);

    @Test
    void mapsOtpChallengeResponse() {
        UUID challengeId = UUID.randomUUID();
        OtpChallenge challenge = new OtpChallenge(
                challengeId,
                UUID.randomUUID(),
                "hash",
                NOW.plusSeconds(300),
                NOW.plusSeconds(60),
                5,
                "127.0.0.1",
                "device",
                NOW
        );

        OtpChallengeResponse response = mapper.toOtpChallengeResponse(challenge);

        assertThat(response.challengeId()).isEqualTo(challengeId);
        assertThat(response.expiresAt()).isEqualTo(NOW.plusSeconds(300));
        assertThat(response.resendAvailableAt()).isEqualTo(NOW.plusSeconds(60));
    }

    @Test
    void mapsIssuedTokens() {
        IssuedAccessToken accessToken =
                new IssuedAccessToken("access-token", NOW.plusSeconds(1200));

        TokenResponse response = mapper.toTokenResponse(
                accessToken,
                "refresh-token",
                NOW.plusSeconds(86400)
        );

        assertThat(response.accessToken()).isEqualTo("access-token");
        assertThat(response.refreshToken()).isEqualTo("refresh-token");
        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.accessExpiresAt()).isEqualTo(NOW.plusSeconds(1200));
        assertThat(response.refreshExpiresAt()).isEqualTo(NOW.plusSeconds(86400));
    }
}
