package com.gymgirl.backend.observability;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.concurrent.atomic.AtomicInteger;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class OperationalMetrics {

    private final MeterRegistry meterRegistry;
    private final AtomicInteger databaseUp = new AtomicInteger();

    public void recordServerError(String method) {
        Counter.builder("gymgirl.api.server.errors")
                .description("HTTP responses with status 5xx")
                .tag("method", method)
                .register(meterRegistry)
                .increment();
    }

    public void recordNotification(String result) {
        Counter.builder("gymgirl.notification.deliveries")
                .description("Notification delivery attempts")
                .tag("result", result)
                .register(meterRegistry)
                .increment();
    }

    public void recordScheduler(String job, String result) {
        Counter.builder("gymgirl.scheduler.executions")
                .description("Scheduler executions by job and result")
                .tag("job", job)
                .tag("result", result)
                .register(meterRegistry)
                .increment();
    }

    public void registerDatabaseGauge() {
        meterRegistry.gauge("gymgirl.database.up", databaseUp);
    }

    public void setDatabaseUp(boolean available) {
        databaseUp.set(available ? 1 : 0);
    }
}
