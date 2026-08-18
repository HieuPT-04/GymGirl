package com.gymgirl.backend.observability;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SchedulerMonitorTest {

    private final SimpleMeterRegistry meterRegistry = new SimpleMeterRegistry();
    private final SchedulerMonitor monitor = new SchedulerMonitor(
            new OperationalMetrics(meterRegistry)
    );

    @Test
    void recordsSuccessAndFailureThenRethrowsFailure() {
        monitor.run("test_job", () -> {
        });
        assertThatThrownBy(() -> monitor.run(
                "test_job",
                () -> {
                    throw new IllegalStateException("failed");
                }
        )).isInstanceOf(IllegalStateException.class);

        assertThat(counter("success")).isEqualTo(1);
        assertThat(counter("failure")).isEqualTo(1);
    }

    private double counter(String result) {
        return meterRegistry.get("gymgirl.scheduler.executions")
                .tag("job", "test_job")
                .tag("result", result)
                .counter()
                .count();
    }
}
