package com.gymgirl.backend.booking;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Testcontainers
class AttendanceIntegrationTest {

    private static final UUID BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID PT_ROLE_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000102");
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

    private UUID assignedPtAccountId;
    private UUID otherPtAccountId;
    private UUID classSessionId;
    private UUID checkedInBookingId;
    private UUID noShowBookingId;
    private UUID customerPackageId;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @BeforeEach
    void seedAttendanceData() {
        assignedPtAccountId = seedCoach();
        otherPtAccountId = seedCoach();
        UUID scheduleWeekId = seedScheduleWeek();
        UUID assignedCoachId = jdbcTemplate.queryForObject(
                "SELECT id FROM coaches WHERE user_account_id = ?",
                UUID.class,
                assignedPtAccountId
        );
        classSessionId = UUID.randomUUID();
        Instant now = Instant.parse("2026-07-26T11:00:00Z");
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
                assignedCoachId,
                Timestamp.from(SLOT_START),
                Timestamp.from(SLOT_START.plusSeconds(3600)),
                Timestamp.from(now),
                Timestamp.from(now)
        );

        CustomerPackageSeed checkedInCustomer = seedCustomerPackage(now);
        customerPackageId = checkedInCustomer.packageId();
        checkedInBookingId = seedBooking(
                scheduleWeekId,
                checkedInCustomer.customerId(),
                checkedInCustomer.packageId()
        );
        CustomerPackageSeed noShowCustomer = seedCustomerPackage(now);
        noShowBookingId = seedBooking(
                scheduleWeekId,
                noShowCustomer.customerId(),
                noShowCustomer.packageId()
        );
    }

    private CustomerPackageSeed seedCustomerPackage(Instant now) {
        UUID customerId = UUID.randomUUID();
        UUID customerAccountId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                customerAccountId,
                phone("07", customerAccountId)
        );
        jdbcTemplate.update(
                """
                INSERT INTO customers (
                    id, user_account_id, home_branch_id, full_name, status
                ) VALUES (?, ?, ?, 'Khách điểm danh', 'ACTIVE')
                """,
                customerId,
                customerAccountId,
                BRANCH_ID
        );
        UUID packageId = UUID.randomUUID();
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
                BRANCH_ID,
                PLAN_ID,
                "attendance-" + packageId,
                "a".repeat(64),
                Timestamp.from(now),
                Timestamp.from(now),
                Timestamp.from(now)
        );
        return new CustomerPackageSeed(customerId, packageId);
    }

    @Test
    void assignedPtRecordsAttendanceIdempotentlyAndNoShowDoesNotConsumeSession()
            throws Exception {
        record(otherPtAccountId, checkedInBookingId, "CHECKED_IN")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));

        record(assignedPtAccountId, checkedInBookingId, "COMPLETED")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code")
                        .value("ATTENDANCE_STATUS_INVALID"));

        record(assignedPtAccountId, checkedInBookingId, "CHECKED_IN")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CHECKED_IN"));
        record(assignedPtAccountId, checkedInBookingId, "CHECKED_IN")
                .andExpect(status().isOk());
        record(assignedPtAccountId, noShowBookingId, "NO_SHOW")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("NO_SHOW"));

        assertThat(jdbcTemplate.queryForObject(
                "SELECT completed_sessions FROM customer_packages WHERE id = ?",
                Integer.class,
                customerPackageId
        )).isZero();
        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM audit_logs
                WHERE target_type = 'Booking'
                  AND action IN ('BOOKING_CHECKED_IN', 'BOOKING_NO_SHOW')
                """,
                Integer.class
        )).isEqualTo(2);
    }

    private org.springframework.test.web.servlet.ResultActions record(
            UUID actorId,
            UUID bookingId,
            String attendanceStatus
    ) throws Exception {
        return mockMvc.perform(put(
                        "/class-sessions/{classSessionId}/attendance/{bookingId}",
                        classSessionId,
                        bookingId
                )
                .with(jwt().jwt(token -> token.subject(actorId.toString())))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"status":"%s"}
                        """.formatted(attendanceStatus)));
    }

    private UUID seedCoach() {
        UUID accountId = UUID.randomUUID();
        UUID coachId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                accountId,
                phone("08", accountId)
        );
        jdbcTemplate.update(
                "INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)",
                accountId,
                PT_ROLE_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO coaches (
                    id, user_account_id, branch_id, full_name,
                    employment_type, status
                ) VALUES (?, ?, ?, 'PT điểm danh', 'PART_TIME', 'ACTIVE')
                """,
                coachId,
                accountId,
                BRANCH_ID
        );
        return accountId;
    }

    private UUID seedScheduleWeek() {
        UUID id = UUID.randomUUID();
        Instant now = Instant.parse("2026-07-26T11:00:00Z");
        jdbcTemplate.update(
                """
                INSERT INTO schedule_weeks (
                    id, branch_id, week_start, status, created_at, updated_at
                ) VALUES (?, ?, ?, 'PUBLISHED', ?, ?)
                """,
                id,
                BRANCH_ID,
                Date.valueOf(LocalDate.of(2026, 7, 27)),
                Timestamp.from(now),
                Timestamp.from(now)
        );
        return id;
    }

    private UUID seedBooking(
            UUID scheduleWeekId,
            UUID customerId,
            UUID packageId
    ) {
        UUID id = UUID.randomUUID();
        Instant now = Instant.parse("2026-07-26T11:00:00Z");
        jdbcTemplate.update(
                """
                INSERT INTO bookings (
                    id, schedule_week_id, customer_id, customer_package_id,
                    branch_id, plan_code, plan_capacity, starts_at, ends_at,
                    class_session_id, status, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?, 'GROUP_1_TO_5', 5, ?, ?,
                    ?, 'ASSIGNED', ?, ?
                )
                """,
                id,
                scheduleWeekId,
                customerId,
                packageId,
                BRANCH_ID,
                Timestamp.from(SLOT_START),
                Timestamp.from(SLOT_START.plusSeconds(3600)),
                classSessionId,
                Timestamp.from(now),
                Timestamp.from(now)
        );
        return id;
    }

    private String phone(String prefix, UUID id) {
        return prefix + id.toString().replace("-", "").substring(0, 8);
    }

    private record CustomerPackageSeed(UUID customerId, UUID packageId) {
    }
}
