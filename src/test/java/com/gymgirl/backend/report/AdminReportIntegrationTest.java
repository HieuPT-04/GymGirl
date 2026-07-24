package com.gymgirl.backend.report;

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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Testcontainers
class AdminReportIntegrationTest {

    private static final UUID BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000301");
    private static final UUID GROUP_PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000001501");
    private static final UUID SMALL_GROUP_PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000001502");
    private static final Instant CREATED_AT =
            Instant.parse("2026-07-20T03:00:00Z");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    MockMvc mockMvc;

    @Autowired
    JdbcTemplate jdbcTemplate;

    UUID coachId;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @BeforeEach
    void seedReportSources() {
        UUID coachAccountId = UUID.randomUUID();
        coachId = UUID.randomUUID();
        insertAccount(coachAccountId, "0913000001");
        jdbcTemplate.update(
                """
                INSERT INTO coaches (
                    id, user_account_id, branch_id, full_name,
                    employment_type, status
                ) VALUES (?, ?, ?, 'PT Báo cáo', 'FULL_TIME', 'ACTIVE')
                """,
                coachId,
                coachAccountId,
                BRANCH_ID
        );

        UUID customerAccountId = UUID.randomUUID();
        UUID customerId = UUID.randomUUID();
        insertAccount(customerAccountId, "0913000002");
        jdbcTemplate.update(
                """
                INSERT INTO customers (
                    id, user_account_id, home_branch_id, full_name,
                    status, created_at, updated_at
                ) VALUES (?, ?, ?, 'Khách báo cáo', 'ACTIVE', ?, ?)
                """,
                customerId,
                customerAccountId,
                BRANCH_ID,
                Timestamp.from(CREATED_AT),
                Timestamp.from(CREATED_AT)
        );

        UUID completedPackageId = seedPackage(
                customerId,
                GROUP_PLAN_ID,
                "GROUP_1_TO_5",
                2_600_000,
                5,
                "COMPLETED",
                12,
                "CASH",
                CREATED_AT
        );
        seedPackage(
                customerId,
                SMALL_GROUP_PLAN_ID,
                "SMALL_GROUP_1_TO_2",
                3_600_000,
                2,
                "ACTIVE",
                0,
                "BANK_TRANSFER",
                CREATED_AT.plusSeconds(86_400)
        );
        seedOperations(customerId, completedPackageId);
    }

    @Test
    void reportsMetricsFiltersDrillDownAndReconciliation() throws Exception {
        mockMvc.perform(get("/admin/reports")
                        .with(jwt().jwt(token ->
                                token.subject(ADMIN_ID.toString())))
                        .param("branchId", BRANCH_ID.toString())
                        .param("from", "2026-07-20")
                        .param("to", "2026-07-26"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.revenue.totalRevenueVnd")
                        .value(6_200_000))
                .andExpect(jsonPath("$.data.revenue.cashRevenueVnd")
                        .value(2_600_000))
                .andExpect(jsonPath("$.data.revenue.bankTransferRevenueVnd")
                        .value(3_600_000))
                .andExpect(jsonPath("$.data.operations.openedClasses").value(1))
                .andExpect(jsonPath("$.data.operations.closedClasses").value(1))
                .andExpect(jsonPath("$.data.operations.occupancyRate").value(40.0))
                .andExpect(jsonPath("$.data.operations.completed").value(1))
                .andExpect(jsonPath("$.data.operations.noShow").value(1))
                .andExpect(jsonPath("$.data.operations.cancelled").value(1))
                .andExpect(jsonPath("$.data.packages.active").value(1))
                .andExpect(jsonPath("$.data.packages.completed").value(1))
                .andExpect(jsonPath("$.data.customers.newCustomers").value(1))
                .andExpect(jsonPath("$.data.customers.repurchasedCustomers")
                        .value(1))
                .andExpect(jsonPath("$.data.customers.noShowCustomers").value(1))
                .andExpect(jsonPath("$.data.coachDailyLoad[0].coachId")
                        .value(coachId.toString()))
                .andExpect(jsonPath("$.data.coachDailyLoad[0].classCount").value(1))
                .andExpect(jsonPath("$.data.coachDailyLoad[0].customerCount")
                        .value(1))
                .andExpect(jsonPath("$.data.reconciliation.revenueMatches")
                        .value(true))
                .andExpect(jsonPath("$.data.reconciliation.progressMatches")
                        .value(true));

        mockMvc.perform(get("/admin/reports")
                        .with(jwt().jwt(token ->
                                token.subject(ADMIN_ID.toString())))
                        .param("branchId", BRANCH_ID.toString())
                        .param("from", "2026-07-20")
                        .param("to", "2026-07-26")
                        .param("planCode", "GROUP_1_TO_5")
                        .param("coachId", coachId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.revenue.totalRevenueVnd")
                        .value(2_600_000))
                .andExpect(jsonPath("$.data.operations.openedClasses").value(1));

        mockMvc.perform(get("/admin/reports/drill-down")
                        .with(jwt().jwt(token ->
                                token.subject(ADMIN_ID.toString())))
                        .param("branchId", BRANCH_ID.toString())
                        .param("from", "2026-07-20")
                        .param("to", "2026-07-26")
                        .param("source", "PAYMENT")
                        .param("limit", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].source").value("PAYMENT"))
                .andExpect(jsonPath("$.data[0].amountVnd").isNumber());
    }

    private UUID seedPackage(
            UUID customerId,
            UUID planId,
            String planCode,
            long price,
            int capacity,
            String status,
            int completedSessions,
            String paymentMethod,
            Instant createdAt
    ) {
        UUID packageId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO customer_packages (
                    id, customer_id, branch_id, package_plan_id, plan_code,
                    plan_name, price_vnd, capacity, total_sessions,
                    completed_sessions, status, idempotency_key,
                    request_fingerprint, activated_at, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?, 'Gói báo cáo', ?, ?, 12, ?, ?, ?, ?, ?, ?, ?
                )
                """,
                packageId,
                customerId,
                BRANCH_ID,
                planId,
                planCode,
                price,
                capacity,
                completedSessions,
                status,
                "report-" + packageId,
                "b".repeat(64),
                Timestamp.from(createdAt),
                Timestamp.from(createdAt),
                Timestamp.from(createdAt)
        );
        jdbcTemplate.update(
                """
                INSERT INTO payments (
                    id, customer_id, customer_package_id, branch_id,
                    amount_vnd, payment_method, status, received_by,
                    paid_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, 'PAID', ?, ?, ?)
                """,
                UUID.randomUUID(),
                customerId,
                packageId,
                BRANCH_ID,
                price,
                paymentMethod,
                ADMIN_ID,
                Timestamp.from(createdAt),
                Timestamp.from(createdAt)
        );
        return packageId;
    }

    private void seedOperations(UUID customerId, UUID packageId) {
        UUID weekId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();
        UUID completedBookingId = UUID.randomUUID();
        Instant startsAt = Instant.parse("2026-07-22T11:00:00Z");
        jdbcTemplate.update(
                """
                INSERT INTO schedule_weeks (
                    id, branch_id, week_start, status, created_at, updated_at
                ) VALUES (?, ?, ?, 'IN_PROGRESS', ?, ?)
                """,
                weekId,
                BRANCH_ID,
                Date.valueOf(LocalDate.of(2026, 7, 20)),
                Timestamp.from(CREATED_AT),
                Timestamp.from(CREATED_AT)
        );
        jdbcTemplate.update(
                """
                INSERT INTO class_sessions (
                    id, schedule_week_id, branch_id, coach_id, plan_code,
                    capacity, starts_at, ends_at, status, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, 'GROUP_1_TO_5', 5, ?, ?, 'CLOSED', ?, ?
                )
                """,
                sessionId,
                weekId,
                BRANCH_ID,
                coachId,
                Timestamp.from(startsAt),
                Timestamp.from(startsAt.plusSeconds(3600)),
                Timestamp.from(CREATED_AT),
                Timestamp.from(CREATED_AT)
        );
        seedBooking(
                completedBookingId,
                weekId,
                sessionId,
                customerId,
                packageId,
                startsAt,
                "COMPLETED"
        );
        seedBooking(
                UUID.randomUUID(),
                weekId,
                sessionId,
                customerId,
                packageId,
                startsAt,
                "NO_SHOW"
        );
        seedBooking(
                UUID.randomUUID(),
                weekId,
                null,
                customerId,
                packageId,
                startsAt.plusSeconds(3600),
                "CANCELLED"
        );
        jdbcTemplate.update(
                """
                INSERT INTO session_ledgers (
                    id, class_session_id, booking_id, customer_package_id,
                    status, applied_at
                ) VALUES (?, ?, ?, ?, 'APPLIED', ?)
                """,
                UUID.randomUUID(),
                sessionId,
                completedBookingId,
                packageId,
                Timestamp.from(startsAt.plusSeconds(3600))
        );
    }

    private void seedBooking(
            UUID bookingId,
            UUID weekId,
            UUID sessionId,
            UUID customerId,
            UUID packageId,
            Instant startsAt,
            String status
    ) {
        jdbcTemplate.update(
                """
                INSERT INTO bookings (
                    id, schedule_week_id, customer_id, customer_package_id,
                    branch_id, plan_code, plan_capacity, starts_at, ends_at,
                    class_session_id, status, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?, 'GROUP_1_TO_5', 5, ?, ?, ?, ?, ?, ?
                )
                """,
                bookingId,
                weekId,
                customerId,
                packageId,
                BRANCH_ID,
                Timestamp.from(startsAt),
                Timestamp.from(startsAt.plusSeconds(3600)),
                sessionId,
                status,
                Timestamp.from(CREATED_AT),
                Timestamp.from(CREATED_AT)
        );
    }

    private void insertAccount(UUID accountId, String phone) {
        jdbcTemplate.update(
                """
                INSERT INTO user_accounts (id, normalized_phone, status)
                VALUES (?, ?, 'ACTIVE')
                """,
                accountId,
                phone
        );
    }
}
