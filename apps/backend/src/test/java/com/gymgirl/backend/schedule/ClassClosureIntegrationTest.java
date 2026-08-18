package com.gymgirl.backend.schedule;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Testcontainers
class ClassClosureIntegrationTest {

    private static final UUID BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID PT_ROLE_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000102");
    private static final UUID ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000301");
    private static final UUID PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000001501");
    private static final Instant SLOT_START =
            Instant.parse("2026-07-27T11:00:00Z");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    MockMvc mockMvc;

    @Autowired
    JdbcTemplate jdbcTemplate;

    private UUID ptAccountId;
    private UUID classSessionId;
    private UUID checkedInBookingId;
    private UUID assignedBookingId;
    private UUID completedPackageId;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @BeforeEach
    void seedClass() {
        Instant now = Instant.parse("2026-07-26T11:00:00Z");
        UUID coachId = UUID.randomUUID();
        ptAccountId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                ptAccountId,
                phone("08", ptAccountId)
        );
        jdbcTemplate.update(
                "INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)",
                ptAccountId,
                PT_ROLE_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO coaches (
                    id, user_account_id, branch_id, full_name,
                    employment_type, status
                ) VALUES (?, ?, ?, 'PT đóng lớp', 'FULL_TIME', 'ACTIVE')
                """,
                coachId,
                ptAccountId,
                BRANCH_ID
        );
        UUID scheduleWeekId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO schedule_weeks (
                    id, branch_id, week_start, status, created_at, updated_at
                ) VALUES (?, ?, ?, 'PUBLISHED', ?, ?)
                """,
                scheduleWeekId,
                BRANCH_ID,
                Date.valueOf(LocalDate.of(2026, 7, 27)),
                Timestamp.from(now),
                Timestamp.from(now)
        );
        classSessionId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO class_sessions (
                    id, schedule_week_id, branch_id, coach_id, plan_code,
                    capacity, starts_at, ends_at, status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, 'GROUP_1_TO_5', 5, ?, ?, 'PUBLISHED', ?, ?)
                """,
                classSessionId,
                scheduleWeekId,
                BRANCH_ID,
                coachId,
                Timestamp.from(SLOT_START),
                Timestamp.from(SLOT_START.plusSeconds(3600)),
                Timestamp.from(now),
                Timestamp.from(now)
        );

        PackageSeed checkedIn = seedPackage(now, 11);
        completedPackageId = checkedIn.packageId();
        checkedInBookingId = seedBooking(
                scheduleWeekId,
                checkedIn,
                "CHECKED_IN"
        );
        seedBooking(scheduleWeekId, seedPackage(now, 0), "NO_SHOW");
        assignedBookingId = seedBooking(
                scheduleWeekId,
                seedPackage(now, 0),
                "ASSIGNED"
        );
    }

    @Test
    void closeIsAtomicIdempotentAndReopenRollsBackProgress() throws Exception {
        close("close-1")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("CLASS_SESSION_HAS_UNPROCESSED_BOOKINGS"))
                .andExpect(jsonPath("$.message").value(
                        "Phải xử lý toàn bộ booking trước khi đóng lớp"
                ));
        jdbcTemplate.update(
                "UPDATE bookings SET status = 'NO_SHOW' WHERE id = ?",
                assignedBookingId
        );

        var executor = Executors.newFixedThreadPool(2);
        try {
            Callable<Integer> close = () -> closeStatus("close-1");
            List<Integer> statuses = executor.invokeAll(List.of(close, close))
                    .stream()
                    .map(future -> {
                        try {
                            return future.get();
                        } catch (Exception exception) {
                            throw new AssertionError(exception);
                        }
                    })
                    .toList();
            assertThat(statuses).containsExactlyInAnyOrder(200, 200);
        } finally {
            executor.shutdownNow();
        }

        assertClosedState();
        close("another-key")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("CLASS_SESSION_ALREADY_CLOSED"));
        reopen(" ")
                .andExpect(status().isBadRequest());
        reopen("Điểm danh nhầm khách")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.data.completedCount").value(0))
                .andExpect(jsonPath("$.data.noShowCount").value(2));

        assertThat(value(
                "SELECT status FROM bookings WHERE id = ?",
                String.class,
                checkedInBookingId
        )).isEqualTo("CHECKED_IN");
        assertThat(value(
                "SELECT completed_sessions FROM customer_packages WHERE id = ?",
                Integer.class,
                completedPackageId
        )).isEqualTo(11);
        assertThat(value(
                "SELECT status FROM customer_packages WHERE id = ?",
                String.class,
                completedPackageId
        )).isEqualTo("ACTIVE");
        assertThat(count(
                "SELECT COUNT(*) FROM session_ledgers WHERE status = 'REVERSED'"
        )).isEqualTo(1);
        assertThat(count("SELECT COUNT(*) FROM class_close_requests")).isZero();
        assertThat(count(
                """
                SELECT COUNT(*) FROM audit_logs
                WHERE action = 'CLASS_SESSION_REOPENED'
                  AND reason = 'Điểm danh nhầm khách'
                """
        )).isEqualTo(1);

        close("close-2")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.completedCount").value(1));
        assertClosedState();
    }

    private void assertClosedState() {
        assertThat(value(
                "SELECT status FROM class_sessions WHERE id = ?",
                String.class,
                classSessionId
        )).isEqualTo("CLOSED");
        assertThat(value(
                "SELECT status FROM bookings WHERE id = ?",
                String.class,
                checkedInBookingId
        )).isEqualTo("COMPLETED");
        assertThat(value(
                "SELECT completed_sessions FROM customer_packages WHERE id = ?",
                Integer.class,
                completedPackageId
        )).isEqualTo(12);
        assertThat(value(
                "SELECT status FROM customer_packages WHERE id = ?",
                String.class,
                completedPackageId
        )).isEqualTo("AWAITING_ASSESSMENT");
        assertThat(count(
                "SELECT COUNT(*) FROM session_ledgers WHERE status = 'APPLIED'"
        )).isEqualTo(1);
        assertThat(count(
                "SELECT COUNT(*) FROM bookings WHERE status = 'NO_SHOW'"
        )).isEqualTo(2);
    }

    private org.springframework.test.web.servlet.ResultActions close(String key)
            throws Exception {
        return mockMvc.perform(post(
                        "/class-sessions/{classSessionId}/close",
                        classSessionId
                )
                .with(jwt().jwt(token ->
                        token.subject(ptAccountId.toString())))
                .header("Idempotency-Key", key));
    }

    private int closeStatus(String key) throws Exception {
        return close(key).andReturn().getResponse().getStatus();
    }

    private org.springframework.test.web.servlet.ResultActions reopen(String reason)
            throws Exception {
        return mockMvc.perform(post(
                        "/class-sessions/{classSessionId}/reopen",
                        classSessionId
                )
                .with(jwt().jwt(token -> token.subject(ADMIN_ID.toString())))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"reason":"%s"}
                        """.formatted(reason)));
    }

    private PackageSeed seedPackage(Instant now, int completedSessions) {
        UUID accountId = UUID.randomUUID();
        UUID customerId = UUID.randomUUID();
        UUID packageId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                accountId,
                phone("07", accountId)
        );
        jdbcTemplate.update(
                """
                INSERT INTO customers (
                    id, user_account_id, home_branch_id, full_name, status
                ) VALUES (?, ?, ?, 'Khách đóng lớp', 'ACTIVE')
                """,
                customerId,
                accountId,
                BRANCH_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO customer_packages (
                    id, customer_id, branch_id, package_plan_id, plan_code,
                    plan_name, price_vnd, capacity, total_sessions,
                    completed_sessions, status, idempotency_key,
                    request_fingerprint, activated_at, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, 'GROUP_1_TO_5', 'Gói nhóm',
                    2600000, 5, 12, ?, 'ACTIVE', ?, ?, ?, ?, ?
                )
                """,
                packageId,
                customerId,
                BRANCH_ID,
                PLAN_ID,
                completedSessions,
                "close-" + packageId,
                "c".repeat(64),
                Timestamp.from(now),
                Timestamp.from(now),
                Timestamp.from(now)
        );
        return new PackageSeed(customerId, packageId);
    }

    private UUID seedBooking(
            UUID scheduleWeekId,
            PackageSeed packageSeed,
            String status
    ) {
        UUID bookingId = UUID.randomUUID();
        Instant now = Instant.parse("2026-07-26T11:00:00Z");
        jdbcTemplate.update(
                """
                INSERT INTO bookings (
                    id, schedule_week_id, customer_id, customer_package_id,
                    branch_id, plan_code, plan_capacity, starts_at, ends_at,
                    class_session_id, status, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?, 'GROUP_1_TO_5', 5, ?, ?,
                    ?, ?, ?, ?
                )
                """,
                bookingId,
                scheduleWeekId,
                packageSeed.customerId(),
                packageSeed.packageId(),
                BRANCH_ID,
                Timestamp.from(SLOT_START),
                Timestamp.from(SLOT_START.plusSeconds(3600)),
                classSessionId,
                status,
                Timestamp.from(now),
                Timestamp.from(now)
        );
        return bookingId;
    }

    private int count(String sql) {
        return jdbcTemplate.queryForObject(sql, Integer.class);
    }

    private <T> T value(String sql, Class<T> type, Object argument) {
        return jdbcTemplate.queryForObject(sql, type, argument);
    }

    private String phone(String prefix, UUID id) {
        return prefix + id.toString().replace("-", "").substring(0, 8);
    }

    private record PackageSeed(UUID customerId, UUID packageId) {
    }
}
