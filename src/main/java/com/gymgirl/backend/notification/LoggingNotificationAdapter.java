package com.gymgirl.backend.notification;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

@Slf4j
@Component
public class LoggingNotificationAdapter implements NotificationAdapter {

    @Override
    public void send(NotificationDelivery delivery) {
        log.info(
                "notification eventId={} type={} aggregateId={}",
                delivery.eventId(),
                delivery.eventType(),
                delivery.aggregateId()
        );
    }
}
