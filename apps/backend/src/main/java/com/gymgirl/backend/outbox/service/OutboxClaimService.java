package com.gymgirl.backend.outbox.service;

import com.gymgirl.backend.config.properties.OutboxProperties;
import com.gymgirl.backend.notification.NotificationDelivery;
import com.gymgirl.backend.outbox.entity.OutboxEvent;
import com.gymgirl.backend.outbox.repository.OutboxEventRepository;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OutboxClaimService {

    private final OutboxEventRepository outboxEventRepository;
    private final OutboxProperties properties;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public List<NotificationDelivery> claim(Instant now) {
        List<OutboxEvent> events = outboxEventRepository.findClaimable(
                now,
                now.minusSeconds(properties.claimTimeoutSeconds()),
                properties.maxAttempts(),
                properties.batchSize()
        );
        events.forEach(event -> event.claim(now));
        return events.stream()
                .map(event -> new NotificationDelivery(
                        event.getId(),
                        event.getEventKey(),
                        event.getEventType(),
                        event.getAggregateId(),
                        event.getPayload()
                ))
                .toList();
    }
}
