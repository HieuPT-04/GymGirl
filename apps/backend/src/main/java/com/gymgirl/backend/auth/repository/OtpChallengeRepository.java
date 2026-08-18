package com.gymgirl.backend.auth.repository;

import com.gymgirl.backend.auth.entity.OtpChallenge;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OtpChallengeRepository extends JpaRepository<OtpChallenge, UUID> {

    Optional<OtpChallenge> findTopByUserIdOrderByCreatedAtDesc(UUID userId);

    long countByUserIdAndCreatedAtAfter(UUID userId, Instant createdAfter);

    long countByRequestIpAndCreatedAtAfter(String requestIp, Instant createdAfter);

    long countByDeviceIdAndCreatedAtAfter(String deviceId, Instant createdAfter);
}
