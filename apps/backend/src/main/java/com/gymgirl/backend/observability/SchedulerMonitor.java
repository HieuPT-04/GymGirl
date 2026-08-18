package com.gymgirl.backend.observability;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class SchedulerMonitor {

    private final OperationalMetrics metrics;

    public void run(String job, Runnable task) {
        try {
            task.run();
            metrics.recordScheduler(job, "success");
        } catch (RuntimeException exception) {
            metrics.recordScheduler(job, "failure");
            throw exception;
        }
    }
}
