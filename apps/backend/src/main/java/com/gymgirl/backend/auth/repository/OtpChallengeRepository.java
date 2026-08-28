package com.gymgirl.backend.auth.repository;

import com.gymgirl.backend.auth.entity.OtpChallenge;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OtpChallengeRepository extends JpaRepository<OtpChallenge, UUID> {

    Optional<OtpChallenge> findTopByUserIdOrderByCreatedAtDesc(UUID userId);

}
