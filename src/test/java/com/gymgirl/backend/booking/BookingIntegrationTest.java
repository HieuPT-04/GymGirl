package com.gymgirl.backend.booking;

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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Import(BookingIntegrationTest.FixedClockConfig.class)
@Testcontainers
class BookingIntegrationTest {

    private static final UUID DEFAULT_BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID GROUP_PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000001501");
    private static final UUID OWNER_ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000301");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    MockMvc mockMvc;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Test
    void userRegistersOnlyOwnActivePackageWithoutOverlapping() throws Exception {
        UUID accountId = seedCustomerWithPackage();
        String request = """
                {
                  "startsAt": "2026-07-27T11:00:00Z"
                }
                """;

        mockMvc.perform(post("/me/bookings")
                        .with(jwtFor(accountId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.planCode").value("GROUP_1_TO_5"))
                .andExpect(jsonPath("$.data.status").value("REGISTERED"))
                .andExpect(jsonPath("$.data.endsAt")
                        .value("2026-07-27T12:00:00Z"));

        mockMvc.perform(post("/me/bookings")
                        .with(jwtFor(accountId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("BOOKING_ALREADY_EXISTS_FOR_DAY"));

        mockMvc.perform(get("/me/bookings").with(jwtFor(accountId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));

        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM bookings WHERE customer_package_id = "
                        + "(SELECT id FROM customer_packages WHERE customer_id = "
                        + "(SELECT id FROM customers WHERE user_account_id = ?))",
                Integer.class,
                accountId
        )).isEqualTo(1);
    }

    @Test
    void adminCannotUseCustomerSelfBookingApi() throws Exception {
        mockMvc.perform(post("/me/bookings")
                        .with(jwtFor(OWNER_ADMIN_ID))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"startsAt":"2026-07-27T11:00:00Z"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    }

    @Test
    void adminSeesClassesSlotsAndMissingCoachesForDemand() throws Exception {
        String startsAt = "2026-07-27T12:00:00Z";
        for (int index = 0; index < 6; index++) {
            UUID accountId = seedCustomerWithPackage();
            mockMvc.perform(post("/me/bookings")
                            .with(jwtFor(accountId))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"startsAt":"%s"}
                                    """.formatted(startsAt)))
                    .andExpect(status().isCreated());
        }
        seedAvailableCoach(
                Instant.parse(startsAt),
                Instant.parse("2026-07-27T13:00:00Z")
        );
        UUID scheduleWeekId = jdbcTemplate.queryForObject(
                "SELECT id FROM schedule_weeks WHERE branch_id = ? "
                        + "AND week_start = DATE '2026-07-27'",
                UUID.class,
                DEFAULT_BRANCH_ID
        );

        mockMvc.perform(get("/booking-demands")
                        .with(jwtFor(OWNER_ADMIN_ID))
                        .param("branchId", DEFAULT_BRANCH_ID.toString())
                        .param("scheduleWeekId", scheduleWeekId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].bookingCount").value(6))
                .andExpect(jsonPath("$.data[0].classCount").value(2))
                .andExpect(jsonPath("$.data[0].projectedSlots").value(10))
                .andExpect(jsonPath("$.data[0].requiredCoachCount").value(2))
                .andExpect(jsonPath("$.data[0].availableCoachCountAtSlot").value(1))
                .andExpect(jsonPath("$.data[0].missingCoachCountAtSlot").value(1));
    }

    private UUID seedCustomerWithPackage() {
        UUID accountId = UUID.randomUUID();
        UUID customerId = UUID.randomUUID();
        UUID customerPackageId = UUID.randomUUID();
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
                ) VALUES (?, ?, ?, 'Khách booking', 'ACTIVE')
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
                customerPackageId,
                customerId,
                DEFAULT_BRANCH_ID,
                GROUP_PLAN_ID,
                "booking-" + customerPackageId,
                "a".repeat(64),
                Timestamp.from(Instant.parse("2026-07-01T00:00:00Z")),
                Timestamp.from(Instant.parse("2026-07-01T00:00:00Z")),
                Timestamp.from(Instant.parse("2026-07-01T00:00:00Z"))
        );
        return accountId;
    }

    private void seedAvailableCoach(Instant startsAt, Instant endsAt) {
        UUID accountId = UUID.randomUUID();
        UUID coachId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                accountId,
                "08" + accountId.toString().replace("-", "").substring(0, 8)
        );
        jdbcTemplate.update(
                "INSERT INTO user_roles (user_id, role_id) "
                        + "SELECT ?, id FROM roles WHERE code = 'PT'",
                accountId
        );
        jdbcTemplate.update(
                """
                INSERT INTO coaches (
                    id, user_account_id, branch_id, full_name,
                    employment_type, status
                ) VALUES (?, ?, ?, 'PT nhu cầu', 'PART_TIME', 'ACTIVE')
                """,
                coachId,
                accountId,
                DEFAULT_BRANCH_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO coach_availabilities (
                    id, coach_id, branch_id, starts_at, ends_at, created_by
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                UUID.randomUUID(),
                coachId,
                DEFAULT_BRANCH_ID,
                Timestamp.from(startsAt),
                Timestamp.from(endsAt),
                accountId
        );
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor jwtFor(
            UUID accountId
    ) {
        return jwt().jwt(token -> token.subject(accountId.toString()));
    }

    @TestConfiguration
    static class FixedClockConfig {

        @Bean
        @Primary
        Clock bookingTestClock() {
            return Clock.fixed(
                    Instant.parse("2026-07-24T08:00:00Z"),
                    ZoneOffset.UTC
            );
        }
    }
}
