package com.gymgirl.backend.auth.service;

import com.gymgirl.backend.auth.repository.OtpChallengeRepository;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OtpAttemptRecorder {

    private final OtpChallengeRepository otpChallengeRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordFailure(UUID challengeId) {
        otpChallengeRepository.findById(challengeId).ifPresent(challenge -> {
            challenge.recordFailedAttempt();
            otpChallengeRepository.save(challenge);
        });
    }
}
