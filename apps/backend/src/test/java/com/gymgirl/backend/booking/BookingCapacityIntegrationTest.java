package com.gymgirl.backend.booking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Import(BookingCapacityIntegrationTest.FixedClockConfig.class)
@Testcontainers
class BookingCapacityIntegrationTest {

    private static final UUID DEFAULT_BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID GROUP_PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000001501");
    private static final Instant NOW =
            Instant.parse("2026-07-24T08:00:00Z");
    private static final Instant FIRST_SLOT =
            Instant.parse("2026-07-28T13:00:00Z");
    private static final Instant SECOND_SLOT =
            Instant.parse("2026-07-28T14:00:00Z");
    private static final Instant ORIGINAL_SLOT =
            Instant.parse("2026-07-29T13:00:00Z");
    private static final Instant FULL_TARGET_SLOT =
            Instant.parse("2026-07-30T13:00:00Z");
    private static final Instant FREE_TARGET_SLOT =
            Instant.parse("2026-07-30T14:00:00Z");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    MockMvc mockMvc;

    @Autowired
    ObjectMapper objectMapper;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Test
    void lastSlotIsAtomicCancellationReleasesItAndDailyRuleUsesVietnamDate()
            throws Exception {
        UUID nextWeekId = seedWeek(
                LocalDate.of(2026, 7, 27),
                "PUBLISHED"
        );
        seedSession(nextWeekId, FIRST_SLOT);
        seedSession(nextWeekId, SECOND_SLOT);
        SeededCustomer first = seedCustomer();
        SeededCustomer second = seedCustomer();

        var executor = Executors.newFixedThreadPool(2);
        List<BookingAttempt> attempts;
        try {
            Callable<BookingAttempt> firstAttempt =
                    () -> create(first.accountId(), FIRST_SLOT);
            Callable<BookingAttempt> secondAttempt =
                    () -> create(second.accountId(), FIRST_SLOT);
            attempts = executor.invokeAll(List.of(firstAttempt, secondAttempt))
                    .stream()
                    .map(future -> {
                        try {
                            return future.get();
                        } catch (Exception exception) {
                            throw new AssertionError(exception);
                        }
                    })
                    .toList();
        } finally {
            executor.shutdownNow();
        }
        assertThat(attempts).extracting(BookingAttempt::status)
                .containsExactlyInAnyOrder(201, 409);
        assertThat(count(
                "SELECT COUNT(*) FROM bookings WHERE starts_at = ? "
                        + "AND status = 'ASSIGNED'",
                Timestamp.from(FIRST_SLOT)
        )).isEqualTo(1);

        BookingAttempt winner = attempts.stream()
                .filter(attempt -> attempt.status() == 201)
                .findFirst()
                .orElseThrow();
        BookingAttempt loser = attempts.stream()
                .filter(attempt -> attempt.status() == 409)
                .findFirst()
                .orElseThrow();
        UUID winnerBookingId = UUID.fromString(
                objectMapper.readTree(winner.body()).path("data").path("id").asText()
        );
        mockMvc.perform(delete("/me/bookings/{id}", winnerBookingId)
                        .with(jwtFor(winner.accountId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));

        JsonNode releasedSlot = findSlot(
                schedule(loser.accountId(), "next"),
                FIRST_SLOT
        );
        assertThat(releasedSlot.path("remainingCapacity").asInt()).isEqualTo(1);

        BookingAttempt retry = create(loser.accountId(), FIRST_SLOT);
        assertThat(retry.status()).isEqualTo(201);
        mockMvc.perform(post("/me/bookings")
                        .with(jwtFor(loser.accountId()))
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody(SECOND_SLOT)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("BOOKING_ALREADY_EXISTS_FOR_DAY"))
                .andExpect(jsonPath("$.message")
                        .value("Khách đã có lịch tập trong ngày"));

        UUID retryBookingId = UUID.fromString(
                objectMapper.readTree(retry.body()).path("data").path("id").asText()
        );
        jdbcTemplate.update(
                "UPDATE bookings SET status = 'NO_SHOW', updated_at = ? WHERE id = ?",
                Timestamp.from(NOW),
                retryBookingId
        );
        mockMvc.perform(post("/me/bookings")
                        .with(jwtFor(loser.accountId()))
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody(SECOND_SLOT)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("ASSIGNED"));

        SeededCustomer lockedCustomer = seedCustomer();
        UUID currentWeekId = seedWeek(
                LocalDate.of(2026, 7, 20),
                "IN_PROGRESS"
        );
        UUID lockedBookingId = seedRegisteredBooking(
                currentWeekId,
                lockedCustomer,
                NOW.plusSeconds(30 * 60)
        );
        mockMvc.perform(delete("/me/bookings/{id}", lockedBookingId)
                        .with(jwtFor(lockedCustomer.accountId())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("BOOKING_CANCELLATION_LOCKED"))
                .andExpect(jsonPath("$.message").value("Ca tập đã khóa hủy"));

        assertThat(count(
                "SELECT COUNT(*) FROM audit_logs WHERE action = 'BOOKING_CANCELLED'"
        )).isEqualTo(1);

        SeededCustomer rescheduleCustomer = seedCustomer();
        UUID originalSessionId = seedSession(nextWeekId, ORIGINAL_SLOT);
        UUID originalBookingId = seedAssignedBooking(
                nextWeekId,
                originalSessionId,
                rescheduleCustomer,
                ORIGINAL_SLOT
        );
        UUID fullSessionId = seedSession(nextWeekId, FULL_TARGET_SLOT);
        seedAssignedBooking(
                nextWeekId,
                fullSessionId,
                seedCustomer(),
                FULL_TARGET_SLOT
        );

        mockMvc.perform(patch(
                                "/me/bookings/{id}/reschedule",
                                originalBookingId
                        )
                        .with(jwtFor(rescheduleCustomer.accountId()))
                        .header("Idempotency-Key", "reschedule-failed")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody(FULL_TARGET_SLOT)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("BOOKING_SLOT_FULL"))
                .andExpect(jsonPath("$.message").value("Ca tập đã đủ chỗ"));
        assertThat(statusOf(originalBookingId)).isEqualTo("ASSIGNED");

        seedSession(nextWeekId, FREE_TARGET_SLOT);
        MvcResult moved = mockMvc.perform(patch(
                                "/me/bookings/{id}/reschedule",
                                originalBookingId
                        )
                        .with(jwtFor(rescheduleCustomer.accountId()))
                        .header("Idempotency-Key", "reschedule-success")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody(FREE_TARGET_SLOT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ASSIGNED"))
                .andReturn();
        String movedId = objectMapper.readTree(
                moved.getResponse().getContentAsByteArray()
        ).path("data").path("id").asText();
        assertThat(statusOf(originalBookingId)).isEqualTo("CANCELLED");

        var rescheduleExecutor = Executors.newFixedThreadPool(2);
        try {
            Callable<MvcResult> repeatedReschedule = () -> mockMvc.perform(patch(
                                    "/me/bookings/{id}/reschedule",
                                    originalBookingId
                            )
                            .with(jwtFor(rescheduleCustomer.accountId()))
                            .header("Idempotency-Key", "reschedule-success")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(bookingBody(FREE_TARGET_SLOT)))
                    .andExpect(status().isOk())
                    .andReturn();
            List<MvcResult> repeatedResults = rescheduleExecutor.invokeAll(List.of(
                            repeatedReschedule,
                            repeatedReschedule
                    ))
                    .stream()
                    .map(future -> {
                        try {
                            return future.get();
                        } catch (Exception exception) {
                            throw new AssertionError(exception);
                        }
                    })
                    .toList();
            assertThat(repeatedResults)
                    .allSatisfy(result -> {
                        try {
                            assertThat(objectMapper.readTree(
                                            result.getResponse()
                                                    .getContentAsByteArray()
                                    )
                                    .path("data")
                                    .path("id")
                                    .asText()).isEqualTo(movedId);
                        } catch (Exception exception) {
                            throw new AssertionError(exception);
                        }
                    });
        } finally {
            rescheduleExecutor.shutdownNow();
        }
        assertThat(count(
                "SELECT COUNT(*) FROM booking_reschedule_requests "
                        + "WHERE original_booking_id = ?",
                originalBookingId
        )).isEqualTo(1);
        assertThat(count(
                "SELECT COUNT(*) FROM audit_logs "
                        + "WHERE action = 'BOOKING_RESCHEDULED'"
        )).isEqualTo(1);
    }

    private BookingAttempt create(UUID accountId, Instant startsAt)
            throws Exception {
        MvcResult result = mockMvc.perform(post("/me/bookings")
                        .with(jwtFor(accountId))
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingBody(startsAt)))
                .andReturn();
        return new BookingAttempt(
                accountId,
                result.getResponse().getStatus(),
                result.getResponse().getContentAsString()
        );
    }

    private JsonNode schedule(UUID accountId, String week) throws Exception {
        MvcResult result = mockMvc.perform(get("/me/schedule")
                        .with(jwtFor(accountId))
                        .param("week", week))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsByteArray())
                .path("data")
                .path("slots");
    }

    private JsonNode findSlot(JsonNode slots, Instant startsAt) {
        for (JsonNode slot : slots) {
            if (startsAt.toString().equals(slot.path("startsAt").asText())) {
                return slot;
            }
        }
        throw new AssertionError("Slot not found: " + startsAt);
    }

    private UUID seedWeek(LocalDate weekStart, String status) {
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO schedule_weeks (
                    id, branch_id, week_start, status, published_at,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                id,
                DEFAULT_BRANCH_ID,
                Date.valueOf(weekStart),
                status,
                "PUBLISHED".equals(status) ? Timestamp.from(NOW) : null,
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        return id;
    }

    private UUID seedSession(UUID scheduleWeekId, Instant startsAt) {
        UUID sessionId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO class_sessions (
                    id, schedule_week_id, branch_id, plan_code, capacity,
                    starts_at, ends_at, status, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, 'GROUP_1_TO_5', 1, ?, ?,
                    'PUBLISHED', ?, ?
                )
                """,
                sessionId,
                scheduleWeekId,
                DEFAULT_BRANCH_ID,
                Timestamp.from(startsAt),
                Timestamp.from(startsAt.plusSeconds(3600)),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        return sessionId;
    }

    private SeededCustomer seedCustomer() {
        UUID accountId = UUID.randomUUID();
        UUID customerId = UUID.randomUUID();
        UUID packageId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                accountId,
                "09" + accountId.toString().replace("-", "").substring(0, 8)
        );
        jdbcTemplate.update(
                "INSERT INTO user_roles (user_id, role_id) "
                        + "SELECT ?, id FROM roles WHERE code = 'USER'",
                accountId
        );
        jdbcTemplate.update(
                """
                INSERT INTO customers (
                    id, user_account_id, home_branch_id, full_name, status
                ) VALUES (?, ?, ?, 'Khách tranh chỗ', 'ACTIVE')
                """,
                customerId,
                accountId,
                DEFAULT_BRANCH_ID
        );
        jdbcTemplate.update(
                "INSERT INTO health_profiles (id, customer_id) VALUES (?, ?)",
                UUID.randomUUID(),
                customerId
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
                    2600000, 1, 12, 0, 'ACTIVE', ?, ?, ?, ?, ?
                )
                """,
                packageId,
                customerId,
                DEFAULT_BRANCH_ID,
                GROUP_PLAN_ID,
                "capacity-" + packageId,
                "d".repeat(64),
                Timestamp.from(NOW),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        return new SeededCustomer(accountId, customerId, packageId);
    }

    private UUID seedRegisteredBooking(
            UUID scheduleWeekId,
            SeededCustomer customer,
            Instant startsAt
    ) {
        UUID bookingId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO bookings (
                    id, schedule_week_id, customer_id, customer_package_id,
                    branch_id, plan_code, plan_capacity, starts_at, ends_at,
                    status, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?, 'GROUP_1_TO_5', 1, ?, ?,
                    'REGISTERED', ?, ?
                )
                """,
                bookingId,
                scheduleWeekId,
                customer.customerId(),
                customer.packageId(),
                DEFAULT_BRANCH_ID,
                Timestamp.from(startsAt),
                Timestamp.from(startsAt.plusSeconds(3600)),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        return bookingId;
    }

    private UUID seedAssignedBooking(
            UUID scheduleWeekId,
            UUID classSessionId,
            SeededCustomer customer,
            Instant startsAt
    ) {
        UUID bookingId = seedRegisteredBooking(
                scheduleWeekId,
                customer,
                startsAt
        );
        jdbcTemplate.update(
                "UPDATE bookings SET status = 'ASSIGNED', class_session_id = ? "
                        + "WHERE id = ?",
                classSessionId,
                bookingId
        );
        return bookingId;
    }

    private String statusOf(UUID bookingId) {
        return jdbcTemplate.queryForObject(
                "SELECT status FROM bookings WHERE id = ?",
                String.class,
                bookingId
        );
    }

    private int count(String sql, Object... args) {
        return jdbcTemplate.queryForObject(sql, Integer.class, args);
    }

    private String bookingBody(Instant startsAt) {
        return """
                {"startsAt":"%s"}
                """.formatted(startsAt);
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor jwtFor(
            UUID accountId
    ) {
        return jwt().jwt(token -> token.subject(accountId.toString()));
    }

    private record SeededCustomer(
            UUID accountId,
            UUID customerId,
            UUID packageId
    ) {
    }

    private record BookingAttempt(UUID accountId, int status, String body) {
    }

    @TestConfiguration
    static class FixedClockConfig {

        @Bean
        @Primary
        Clock bookingCapacityTestClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }
}
