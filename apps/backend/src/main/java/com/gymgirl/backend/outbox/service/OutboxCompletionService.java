package com.gymgirl.backend.outbox.service;

import com.gymgirl.backend.config.properties.OutboxProperties;
import com.gymgirl.backend.outbox.entity.OutboxEvent;
import com.gymgirl.backend.outbox.model.OutboxStatus;
import com.gymgirl.backend.outbox.repository.OutboxEventRepository;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OutboxCompletionService {

    private final OutboxEventRepository outboxEventRepository;
    private final OutboxProperties properties;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markSent(UUID eventId, Instant now) {
        OutboxEvent event = processingEvent(eventId);
        event.markSent(now);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markFailed(UUID eventId, Instant now) {
        OutboxEvent event = processingEvent(eventId);
        long multiplier = 1L << Math.min(event.getAttempts() - 1, 10);
        long delay = properties.retryBaseSeconds() * multiplier;
        event.markFailed(
                "Notification delivery failed",
                now.plusSeconds(delay)
        );
    }

    private OutboxEvent processingEvent(UUID eventId) {
        OutboxEvent event = outboxEventRepository.findByIdForUpdate(eventId)
                .orElseThrow();
        if (event.getStatus() != OutboxStatus.PROCESSING) {
            throw new IllegalStateException("Outbox event is not processing");
        }
        return event;
    }
}
