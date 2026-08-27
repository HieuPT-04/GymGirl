package com.gymgirl.backend.auth.service;

import com.gymgirl.backend.auth.dto.response.UserPresenceResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

@Service
public class UserPresenceService {

    private static final Duration ONLINE_WINDOW = Duration.ofSeconds(20);

    private final Map<UUID, Instant> lastSeenByUserId = new ConcurrentHashMap<>();

    public UserPresenceResponse heartbeat(UUID userId) {
        Instant now = Instant.now();
        lastSeenByUserId.put(userId, now);
        return new UserPresenceResponse(userId, true, now);
    }

    public UserPresenceResponse offline(UUID userId) {
        lastSeenByUserId.remove(userId);
        return new UserPresenceResponse(userId, false, null);
    }

    public UserPresenceResponse get(UUID userId) {
        Instant lastSeenAt = lastSeenByUserId.get(userId);
        boolean online = lastSeenAt != null &&
                lastSeenAt.isAfter(Instant.now().minus(ONLINE_WINDOW));
        return new UserPresenceResponse(userId, online, lastSeenAt);
    }
}
