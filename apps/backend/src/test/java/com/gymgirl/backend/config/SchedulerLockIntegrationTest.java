package com.gymgirl.backend.config;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import javax.sql.DataSource;
import net.javacrumbs.shedlock.core.DefaultLockingTaskExecutor;
import net.javacrumbs.shedlock.core.LockConfiguration;
import net.javacrumbs.shedlock.provider.jdbctemplate.JdbcTemplateLockProvider;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("dev")
@Testcontainers
class SchedulerLockIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    DataSource dataSource;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Test
    void twoInstancesRunOnlyOneCopyOfTheSameJob() throws Exception {
        var first = new DefaultLockingTaskExecutor(lockProvider());
        var second = new DefaultLockingTaskExecutor(lockProvider());
        var executions = new AtomicInteger();
        var firstStarted = new CountDownLatch(1);
        var releaseFirst = new CountDownLatch(1);
        var pool = Executors.newSingleThreadExecutor();
        try {
            Runnable firstTask = () -> {
                executions.incrementAndGet();
                firstStarted.countDown();
                await(releaseFirst);
            };
            var firstRun = pool.submit(() -> first.executeWithLock(
                    firstTask,
                    lock("multi-instance-job")
            ));
            assertThat(firstStarted.await(5, TimeUnit.SECONDS)).isTrue();

            second.executeWithLock(
                    (Runnable) executions::incrementAndGet,
                    lock("multi-instance-job")
            );
            releaseFirst.countDown();
            firstRun.get(5, TimeUnit.SECONDS);

            assertThat(executions).hasValue(1);
        } finally {
            releaseFirst.countDown();
            pool.shutdownNow();
        }
    }

    private JdbcTemplateLockProvider lockProvider() {
        return new JdbcTemplateLockProvider(
                JdbcTemplateLockProvider.Configuration.builder()
                        .withJdbcTemplate(new JdbcTemplate(dataSource))
                        .usingDbTime()
                        .build()
        );
    }

    private LockConfiguration lock(String name) {
        return new LockConfiguration(
                Instant.now(),
                name,
                Duration.ofMinutes(1),
                Duration.ZERO
        );
    }

    private void await(CountDownLatch latch) {
        try {
            latch.await(5, TimeUnit.SECONDS);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        }
    }
}
