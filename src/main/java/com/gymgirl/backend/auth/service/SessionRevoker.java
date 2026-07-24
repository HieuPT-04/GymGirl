package com.gymgirl.backend.auth.service;

import com.gymgirl.backend.auth.entity.RefreshSession;
import com.gymgirl.backend.auth.repository.RefreshSessionRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SessionRevoker {

    private final RefreshSessionRepository refreshSessionRepository;
    private final Clock clock;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void revokeAllNow(UUID userId) {
        revokeAll(userId, clock.instant());
    }

    @Transactional
    public void revokeAll(UUID userId, Instant now) {
        List<RefreshSession> sessions =
                refreshSessionRepository.findAllByUserIdAndRevokedAtIsNull(userId);
        sessions.forEach(session -> session.revoke(now));
        refreshSessionRepository.saveAll(sessions);
    }
}
