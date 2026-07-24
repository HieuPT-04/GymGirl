package com.gymgirl.backend.outbox.service;

import com.gymgirl.backend.observability.SchedulerMonitor;
import lombok.RequiredArgsConstructor;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class OutboxScheduledJob {

    private final OutboxWorker outboxWorker;
    private final SchedulerMonitor schedulerMonitor;

    @Scheduled(
            fixedDelayString = "${app.scheduler.outbox-poll-ms:5000}",
            initialDelayString = "${app.scheduler.outbox-initial-delay-ms:60000}"
    )
    @SchedulerLock(
            name = "outboxNotificationDelivery",
            lockAtMostFor = "PT5M"
    )
    public void deliverNotifications() {
        schedulerMonitor.run(
                "outbox_notification_delivery",
                outboxWorker::processBatch
        );
    }
}
