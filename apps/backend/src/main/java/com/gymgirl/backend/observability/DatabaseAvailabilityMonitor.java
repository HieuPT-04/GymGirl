package com.gymgirl.backend.observability;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class DatabaseAvailabilityMonitor {

    private final JdbcTemplate jdbcTemplate;
    private final OperationalMetrics metrics;

    @PostConstruct
    void registerGauge() {
        metrics.registerDatabaseGauge();
    }

    @Scheduled(
            fixedDelayString = "${app.scheduler.database-health-poll-ms:30000}"
    )
    public void check() {
        try {
            Integer result = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            metrics.setDatabaseUp(Integer.valueOf(1).equals(result));
        } catch (DataAccessException exception) {
            metrics.setDatabaseUp(false);
            log.error("database availability check failed");
        }
    }
}
