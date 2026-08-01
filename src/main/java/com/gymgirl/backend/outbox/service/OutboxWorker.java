package com.gymgirl.backend.outbox.service;

import com.gymgirl.backend.notification.NotificationAdapter;
import com.gymgirl.backend.notification.NotificationDelivery;
import com.gymgirl.backend.observability.OperationalMetrics;
import java.time.Clock;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class OutboxWorker {

    private final OutboxClaimService claimService;
    private final OutboxCompletionService completionService;
    private final NotificationAdapter notificationAdapter;
    private final OperationalMetrics metrics;
    private final Clock clock;

    public int processBatch() {
        Instant claimedAt = clock.instant();
        var deliveries = claimService.claim(claimedAt);
        for (NotificationDelivery delivery : deliveries) {
            try {
                notificationAdapter.send(delivery);
                completionService.markSent(delivery.eventId(), clock.instant());
                metrics.recordNotification("success");
            } catch (RuntimeException exception) {
                metrics.recordNotification("failure");
                log.warn(
                        "notification delivery failed eventId={} type={}",
                        delivery.eventId(),
                        delivery.eventType()
                );
                completionService.markFailed(delivery.eventId(), clock.instant());
            }
        }
        return deliveries.size();
    }
}
