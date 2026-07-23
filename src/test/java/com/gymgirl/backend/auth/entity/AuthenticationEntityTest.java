package com.gymgirl.backend.auth.entity;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AuthenticationEntityTest {

    private static final Instant NOW = Instant.parse("2026-07-23T10:00:00Z");

    @Test
    void otpBecomesUnavailableAfterMaximumFailuresOrConsumption() {
        OtpChallenge challenge = new OtpChallenge(
                UUID.randomUUID(),
                UUID.randomUUID(),
                "hash",
                NOW.plusSeconds(300),
                NOW.plusSeconds(60),
                2,
                "127.0.0.1",
                "device",
                NOW
        );

        assertThat(challenge.isUsableAt(NOW)).isTrue();
        challenge.recordFailedAttempt();
        challenge.recordFailedAttempt();
        assertThat(challenge.isUsableAt(NOW)).isFalse();

        OtpChallenge consumed = new OtpChallenge(
                UUID.randomUUID(),
                UUID.randomUUID(),
                "hash",
                NOW.plusSeconds(300),
                NOW.plusSeconds(60),
                2,
                "127.0.0.1",
                "device",
                NOW
        );
        consumed.consume(NOW);
        assertThat(consumed.isUsableAt(NOW)).isFalse();
    }

    @Test
    void refreshRotationRevokesOldSessionAndLinksReplacement() {
        UUID replacementId = UUID.randomUUID();
        RefreshSession session = new RefreshSession(
                UUID.randomUUID(),
                UUID.randomUUID(),
                "hash",
                "device",
                NOW.plusSeconds(3600),
                NOW
        );

        assertThat(session.isActiveAt(NOW)).isTrue();
        session.rotateTo(replacementId, NOW);

        assertThat(session.isActiveAt(NOW)).isFalse();
        assertThat(session.getReplacedById()).isEqualTo(replacementId);
        assertThat(session.getRevokedAt()).isEqualTo(NOW);
    }
}
