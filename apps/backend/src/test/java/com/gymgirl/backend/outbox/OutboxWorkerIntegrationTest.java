package com.gymgirl.backend.outbox;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.notification.NotificationAdapter;
import com.gymgirl.backend.notification.NotificationDelivery;
import com.gymgirl.backend.outbox.service.OutboxClaimService;
import com.gymgirl.backend.outbox.service.OutboxWorker;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("dev")
@Import(OutboxWorkerIntegrationTest.AdapterConfig.class)
@Testcontainers
class OutboxWorkerIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    JdbcTemplate jdbcTemplate;

    @Autowired
    ObjectMapper objectMapper;

    @Autowired
    OutboxClaimService claimService;

    @Autowired
    OutboxWorker worker;

    @Autowired
    RecordingAdapter adapter;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @BeforeEach
    void reset() {
        jdbcTemplate.update("DELETE FROM outbox_events");
        adapter.reset();
    }

    @Test
    void concurrentWorkersClaimEachEventOnlyOnce() throws Exception {
        seedEvent("claim-1");
        seedEvent("claim-2");
        var executor = Executors.newFixedThreadPool(2);
        try {
            Instant now = Instant.now().plusSeconds(1);
            Callable<List<NotificationDelivery>> claim = () ->
                    claimService.claim(now);
            List<NotificationDelivery> claimed = executor
                    .invokeAll(List.of(claim, claim))
                    .stream()
                    .flatMap(future -> {
                        try {
                            return future.get().stream();
                        } catch (Exception exception) {
                            throw new AssertionError(exception);
                        }
                    })
                    .toList();
            assertThat(claimed).hasSize(2);
            assertThat(claimed)
                    .extracting(NotificationDelivery::idempotencyKey)
                    .containsExactlyInAnyOrder("claim-1", "claim-2");
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void workerRetriesWithIdempotencyKeyAndDoesNotCallAdapterInTransaction() {
        seedEvent("retry-1");
        adapter.failNext = true;

        assertThat(worker.processBatch()).isEqualTo(1);
        assertThat(value("status", String.class)).isEqualTo("FAILED");
        assertThat(value("attempts", Integer.class)).isEqualTo(1);
        assertThat(worker.processBatch()).isZero();

        jdbcTemplate.update(
                "UPDATE outbox_events SET available_at = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(1))
        );
        assertThat(worker.processBatch()).isEqualTo(1);
        assertThat(value("status", String.class)).isEqualTo("SENT");
        assertThat(value("attempts", Integer.class)).isEqualTo(2);
        assertThat(worker.processBatch()).isZero();
        assertThat(adapter.keys).containsExactly("retry-1", "retry-1");
        assertThat(adapter.transactionActive).containsOnly(false);
    }

    private void seedEvent(String eventKey) {
        Instant now = Instant.now().minusSeconds(1);
        jdbcTemplate.update(
                """
                INSERT INTO outbox_events (
                    id, event_key, event_type, aggregate_type, aggregate_id,
                    payload, status, attempts, available_at, created_at
                ) VALUES (?, ?, 'TEST_NOTIFICATION', 'Test', ?, CAST(? AS JSONB),
                          'PENDING', 0, ?, ?)
                """,
                UUID.randomUUID(),
                eventKey,
                UUID.randomUUID(),
                objectMapper.createObjectNode()
                        .put("message", "Kiểm thử")
                        .toString(),
                java.sql.Timestamp.from(now),
                java.sql.Timestamp.from(now)
        );
    }

    private <T> T value(String column, Class<T> type) {
        return jdbcTemplate.queryForObject(
                "SELECT " + column + " FROM outbox_events",
                type
        );
    }

    @TestConfiguration
    static class AdapterConfig {

        @Bean
        @Primary
        RecordingAdapter recordingAdapter() {
            return new RecordingAdapter();
        }
    }

    static class RecordingAdapter implements NotificationAdapter {

        private final List<String> keys = new ArrayList<>();
        private final List<Boolean> transactionActive = new ArrayList<>();
        private boolean failNext;

        @Override
        public synchronized void send(NotificationDelivery delivery) {
            keys.add(delivery.idempotencyKey());
            transactionActive.add(
                    TransactionSynchronizationManager
                            .isActualTransactionActive()
            );
            if (failNext) {
                failNext = false;
                throw new IllegalStateException("provider unavailable");
            }
        }

        synchronized void reset() {
            keys.clear();
            transactionActive.clear();
            failNext = false;
        }
    }
}
