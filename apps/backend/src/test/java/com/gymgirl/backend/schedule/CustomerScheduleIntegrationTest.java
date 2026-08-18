package com.gymgirl.backend.schedule;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Import(CustomerScheduleIntegrationTest.FixedClockConfig.class)
@Testcontainers
class CustomerScheduleIntegrationTest {

    private static final UUID DEFAULT_BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID GROUP_PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000001501");
    private static final Instant NOW =
            Instant.parse("2026-07-24T08:00:00Z");
    private static final Instant NEXT_SLOT =
            Instant.parse("2026-07-27T11:00:00Z");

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
    void mobileUserSeesOnlyOwnPlanForCurrentAndNextWeek() throws Exception {
        SeededCustomer customer = seedGroupCustomer();

        MvcResult openSchedule = getSchedule(customer.accountId(), "next");
        JsonNode openData = body(openSchedule).path("data");
        UUID nextWeekId = UUID.fromString(
                openData.path("scheduleWeekId").asText()
        );
        assertThat(openData.path("week").asText()).isEqualTo("NEXT");
        assertThat(openData.path("status").asText())
                .isEqualTo("CUSTOMER_BOOKING_OPEN");
        assertThat(openData.path("planCode").asText())
                .isEqualTo("GROUP_1_TO_5");
        assertThat(openData.path("slots").size()).isEqualTo(119);
        assertThat(openData.path("slots").get(0).path("state").asText())
                .isEqualTo("BOOKING_OPEN");

        UUID bookingId = seedBooking(
                nextWeekId,
                customer.customerId(),
                customer.packageId(),
                NEXT_SLOT
        );
        JsonNode registered = body(getSchedule(customer.accountId(), "next"))
                .path("data")
                .path("slots");
        assertThat(findSlot(registered, NEXT_SLOT).path("state").asText())
                .isEqualTo("REGISTERED");
        assertThat(findSlot(registered, NEXT_SLOT).path("message").asText())
                .isEqualTo("Bạn đã đăng ký");

        UUID groupSessionId = seedPublishedSession(
                nextWeekId,
                NEXT_SLOT,
                "GROUP_1_TO_5",
                5
        );
        seedPublishedSession(
                nextWeekId,
                NEXT_SLOT,
                "SMALL_GROUP_1_TO_2",
                2
        );
        jdbcTemplate.update(
                "UPDATE schedule_weeks SET status = 'PUBLISHED', "
                        + "published_at = ?, updated_at = ? WHERE id = ?",
                Timestamp.from(NOW),
                Timestamp.from(NOW),
                nextWeekId
        );
        jdbcTemplate.update(
                "UPDATE bookings SET status = 'ASSIGNED', class_session_id = ?, "
                        + "updated_at = ? WHERE id = ?",
                groupSessionId,
                Timestamp.from(NOW),
                bookingId
        );

        SeededCustomer availableCustomer = seedGroupCustomer();
        JsonNode published = body(
                getSchedule(availableCustomer.accountId(), "next")
        ).path("data");
        assertThat(published.path("slots").size()).isEqualTo(1);
        JsonNode availableSlot = published.path("slots").get(0);
        assertThat(availableSlot.path("state").asText()).isEqualTo("AVAILABLE");
        assertThat(availableSlot.path("message").asText())
                .isEqualTo("Còn 4 chỗ");
        assertThat(availableSlot.path("remainingCapacity").asInt()).isEqualTo(4);

        MvcResult current = getSchedule(availableCustomer.accountId(), "current");
        UUID currentWeekId = UUID.fromString(
                body(current).path("data").path("scheduleWeekId").asText()
        );
        Instant lockedSlot = NOW.plusSeconds(30 * 60);
        seedPublishedSession(
                currentWeekId,
                lockedSlot,
                "GROUP_1_TO_5",
                5
        );
        JsonNode locked = body(
                getSchedule(availableCustomer.accountId(), "current")
        ).path("data").path("slots").get(0);
        assertThat(locked.path("state").asText()).isEqualTo("LOCKED");
        assertThat(locked.path("message").asText())
                .isEqualTo("Đã khóa đăng ký");
    }

    @Test
    void rejectsUnknownWeekTabAndAdminAccess() throws Exception {
        SeededCustomer customer = seedGroupCustomer();
        mockMvc.perform(get("/me/schedule")
                        .with(jwtFor(customer.accountId()))
                        .param("week", "future"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code")
                        .value("SCHEDULE_WEEK_TAB_INVALID"));

        mockMvc.perform(get("/me/schedule")
                        .with(jwtFor(UUID.fromString(
                                "00000000-0000-0000-0000-000000000301"
                        )))
                        .param("week", "next"))
                .andExpect(status().isForbidden());
    }

    private SeededCustomer seedGroupCustomer() {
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
                ) VALUES (?, ?, ?, 'Khách xem lịch', 'ACTIVE')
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
                    2600000, 5, 12, 0, 'ACTIVE', ?, ?, ?, ?, ?
                )
                """,
                packageId,
                customerId,
                DEFAULT_BRANCH_ID,
                GROUP_PLAN_ID,
                "schedule-view-" + packageId,
                "c".repeat(64),
                Timestamp.from(NOW),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        return new SeededCustomer(accountId, customerId, packageId);
    }

    private UUID seedBooking(
            UUID scheduleWeekId,
            UUID customerId,
            UUID packageId,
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
                    ?, ?, ?, ?, ?, 'GROUP_1_TO_5', 5, ?, ?,
                    'REGISTERED', ?, ?
                )
                """,
                bookingId,
                scheduleWeekId,
                customerId,
                packageId,
                DEFAULT_BRANCH_ID,
                Timestamp.from(startsAt),
                Timestamp.from(startsAt.plusSeconds(3600)),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        return bookingId;
    }

    private UUID seedPublishedSession(
            UUID scheduleWeekId,
            Instant startsAt,
            String planCode,
            int capacity
    ) {
        UUID sessionId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO class_sessions (
                    id, schedule_week_id, branch_id, plan_code, capacity,
                    starts_at, ends_at, status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PUBLISHED', ?, ?)
                """,
                sessionId,
                scheduleWeekId,
                DEFAULT_BRANCH_ID,
                planCode,
                capacity,
                Timestamp.from(startsAt),
                Timestamp.from(startsAt.plusSeconds(3600)),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        return sessionId;
    }

    private MvcResult getSchedule(UUID accountId, String week) throws Exception {
        return mockMvc.perform(get("/me/schedule")
                        .with(jwtFor(accountId))
                        .param("week", week))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.scheduleWeekId").isNotEmpty())
                .andExpect(jsonPath("$.data.slots").isArray())
                .andReturn();
    }

    private JsonNode findSlot(JsonNode slots, Instant startsAt) {
        for (JsonNode slot : slots) {
            if (startsAt.toString().equals(slot.path("startsAt").asText())) {
                return slot;
            }
        }
        throw new AssertionError("Slot not found: " + startsAt);
    }

    private JsonNode body(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsByteArray());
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

    @TestConfiguration
    static class FixedClockConfig {

        @Bean
        @Primary
        Clock customerScheduleTestClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }
}
