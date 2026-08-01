package com.gymgirl.backend.assessment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Testcontainers
class FinalAssessmentIntegrationTest {

    private static final UUID BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000301");
    private static final Instant NOW = Instant.parse("2026-07-24T08:00:00Z");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    MockMvc mockMvc;

    @Autowired
    ObjectMapper objectMapper;

    @Autowired
    JdbcTemplate jdbcTemplate;

    UUID lastCoachAccountId;
    UUID assignedCoachAccountId;
    UUID assignedCoachId;
    UUID customerPackageId;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @BeforeEach
    void seedCompletedPackage() {
        UUID lastCoachId = UUID.randomUUID();
        lastCoachAccountId = seedCoach(lastCoachId, "11", "PT ca cuối");
        assignedCoachId = UUID.randomUUID();
        assignedCoachAccountId = seedCoach(
                assignedCoachId,
                "12",
                "PT được chỉ định"
        );

        UUID customerAccountId = UUID.randomUUID();
        UUID customerId = UUID.randomUUID();
        customerPackageId = UUID.randomUUID();
        UUID planId = jdbcTemplate.queryForObject(
                "SELECT id FROM package_plans ORDER BY capacity DESC LIMIT 1",
                UUID.class
        );
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                customerAccountId,
                phone("09", customerAccountId)
        );
        jdbcTemplate.update(
                """
                INSERT INTO customers (
                    id, user_account_id, home_branch_id, full_name, status
                ) VALUES (?, ?, ?, 'Khách đủ 12 buổi', 'ACTIVE')
                """,
                customerId,
                customerAccountId,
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
                    ?, ?, ?, ?, 'GROUP_1_TO_5', 'Gói kiểm thử',
                    2600000, 5, 12, 12, 'AWAITING_ASSESSMENT',
                    ?, ?, ?, ?, ?
                )
                """,
                customerPackageId,
                customerId,
                BRANCH_ID,
                planId,
                "assessment-" + customerPackageId,
                "a".repeat(64),
                Timestamp.from(NOW),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        jdbcTemplate.update(
                """
                INSERT INTO package_measurements (
                    id, customer_package_id, measurement_type,
                    height_cm, weight_kg, body_fat_percentage,
                    muscle_mass_kg, waist_cm, measured_by,
                    measured_at, created_at
                ) VALUES (?, ?, 'INITIAL', 160, 65, 30, 24, 80, ?, ?, ?)
                """,
                UUID.randomUUID(),
                customerPackageId,
                ADMIN_ID,
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        jdbcTemplate.update(
                """
                INSERT INTO payments (
                    id, customer_id, customer_package_id, branch_id,
                    amount_vnd, payment_method, status, payment_reference,
                    received_by, paid_at, created_at
                ) VALUES (?, ?, ?, ?, 2600000, 'CASH', 'PAID', ?, ?, ?, ?)
                """,
                UUID.randomUUID(),
                customerId,
                customerPackageId,
                BRANCH_ID,
                "assessment-payment-" + customerPackageId,
                ADMIN_ID,
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        jdbcTemplate.update(
                """
                INSERT INTO training_goals (
                    id, customer_package_id, target_weight_kg,
                    target_body_fat_percentage, target_waist_cm, note,
                    created_at, updated_at
                ) VALUES (?, ?, 60, 25, 74, 'Mục tiêu kiểm thử', ?, ?)
                """,
                UUID.randomUUID(),
                customerPackageId,
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        seedLastCompletedSession(
                customerId,
                lastCoachId,
                customerPackageId
        );
    }

    @Test
    void lastCoachSubmitsThenAssignedCoachResubmitsAndAdminApproves()
            throws Exception {
        submit(assignedCoachAccountId, 60, "Không phải PT buổi cuối")
                .andExpect(status().isForbidden());

        JsonNode firstSubmission = body(
                submit(lastCoachAccountId, 60, "Đánh giá sau 12 buổi")
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.data.status").value("SUBMITTED"))
                        .andExpect(jsonPath("$.data.changes.weightKg").value(-5))
                        .andReturn()
        );
        assertThat(firstSubmission.path("data").path("changes")
                .path("bmi").decimalValue()).isNegative();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT status FROM customer_packages WHERE id = ?",
                String.class,
                customerPackageId
        )).isEqualTo("AWAITING_ASSESSMENT");
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM final_assessments "
                        + "WHERE customer_package_id = ?",
                Integer.class,
                customerPackageId
        )).isEqualTo(1);
        UUID persistedCoachId = jdbcTemplate.queryForObject(
                "SELECT id FROM coaches WHERE user_account_id = ?",
                UUID.class,
                lastCoachAccountId
        );
        assertThat(jdbcTemplate.queryForObject(
                "SELECT assigned_coach_id FROM final_assessments "
                        + "WHERE customer_package_id = ?",
                UUID.class,
                customerPackageId
        )).isEqualTo(persistedCoachId);

        mockMvc.perform(get("/me/coach/final-assessments")
                        .with(jwt().jwt(token ->
                                token.subject(lastCoachAccountId.toString()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].customerPackage.id")
                        .value(customerPackageId.toString()))
                .andExpect(jsonPath("$.data[0].assessment.status")
                        .value("SUBMITTED"));
        mockMvc.perform(get("/admin/final-assessments")
                        .param("branchId", BRANCH_ID.toString())
                        .with(jwt().jwt(token ->
                                token.subject(ADMIN_ID.toString()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].customerPackage.id")
                        .value(customerPackageId.toString()))
                .andExpect(jsonPath("$.data[0].assessment.status")
                        .value("SUBMITTED"));

        review("REJECT", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code")
                        .value("FINAL_ASSESSMENT_REJECTION_REASON_REQUIRED"));
        review("REJECT", "Cần đo lại cân nặng")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REJECTED"));

        mockMvc.perform(put(
                                "/customer-packages/{id}/final-assessment/assignee",
                                customerPackageId
                        )
                        .with(jwt().jwt(token ->
                                token.subject(ADMIN_ID.toString())))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsBytes(Map.of(
                                "coachId",
                                assignedCoachId
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assignedCoachId")
                        .value(assignedCoachId.toString()));

        submit(assignedCoachAccountId, 59, "Đã đo lại và cập nhật")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.data.changes.weightKg").value(-6));
        review("APPROVE", "Đạt mục tiêu")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        assertThat(jdbcTemplate.queryForObject(
                "SELECT status FROM customer_packages WHERE id = ?",
                String.class,
                customerPackageId
        )).isEqualTo("COMPLETED");
        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM package_measurements
                WHERE customer_package_id = ?
                  AND measurement_type = 'FINAL'
                """,
                Integer.class,
                customerPackageId
        )).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM final_assessments
                WHERE customer_package_id = ?
                """,
                Integer.class,
                customerPackageId
        )).isEqualTo(1);
    }

    private org.springframework.test.web.servlet.ResultActions submit(
            UUID actorId,
            int weightKg,
            String comment
    ) throws Exception {
        return mockMvc.perform(post(
                                "/customer-packages/{id}/final-assessment/submit",
                                customerPackageId
                        )
                        .with(jwt().jwt(token ->
                                token.subject(actorId.toString())))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsBytes(Map.of(
                                "heightCm", 160,
                                "weightKg", weightKg,
                                "bodyFatPercentage", 25,
                                "muscleMassKg", 26,
                                "waistCm", 74,
                                "comment", comment
                        ))));
    }

    private org.springframework.test.web.servlet.ResultActions review(
            String decision,
            String reason
    ) throws Exception {
        var request = objectMapper.createObjectNode().put("decision", decision);
        if (reason != null) {
            request.put("reason", reason);
        }
        return mockMvc.perform(post(
                                "/customer-packages/{id}/final-assessment/review",
                                customerPackageId
                        )
                        .with(jwt().jwt(token ->
                                token.subject(ADMIN_ID.toString())))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsBytes(request)));
    }

    private UUID seedCoach(UUID coachId, String prefix, String name) {
        UUID accountId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                accountId,
                phone(prefix, accountId)
        );
        jdbcTemplate.update(
                """
                INSERT INTO user_roles (user_id, role_id)
                SELECT ?, id FROM roles WHERE code = 'PT'
                """,
                accountId
        );
        jdbcTemplate.update(
                """
                INSERT INTO coaches (
                    id, user_account_id, branch_id, full_name,
                    employment_type, status
                ) VALUES (?, ?, ?, ?, 'FULL_TIME', 'ACTIVE')
                """,
                coachId,
                accountId,
                BRANCH_ID,
                name
        );
        return accountId;
    }

    private void seedLastCompletedSession(
            UUID customerId,
            UUID coachId,
            UUID packageId
    ) {
        UUID weekId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();
        UUID bookingId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO schedule_weeks (
                    id, branch_id, week_start, status, created_at, updated_at
                ) VALUES (?, ?, ?, 'COMPLETED', ?, ?)
                """,
                weekId,
                BRANCH_ID,
                Date.valueOf(LocalDate.of(2026, 7, 13)),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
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
                Timestamp.from(NOW.minusSeconds(7200)),
                Timestamp.from(NOW.minusSeconds(3600)),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        jdbcTemplate.update(
                """
                INSERT INTO bookings (
                    id, schedule_week_id, customer_id, customer_package_id,
                    branch_id, plan_code, plan_capacity, starts_at, ends_at,
                    class_session_id, status, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?, 'GROUP_1_TO_5', 5, ?, ?,
                    ?, 'COMPLETED', ?, ?
                )
                """,
                bookingId,
                weekId,
                customerId,
                packageId,
                BRANCH_ID,
                Timestamp.from(NOW.minusSeconds(7200)),
                Timestamp.from(NOW.minusSeconds(3600)),
                sessionId,
                Timestamp.from(NOW),
                Timestamp.from(NOW)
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
                bookingId,
                packageId,
                Timestamp.from(NOW)
        );
    }

    private JsonNode body(
            org.springframework.test.web.servlet.MvcResult result
    ) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsByteArray());
    }

    private String phone(String prefix, UUID id) {
        return prefix + id.toString().replace("-", "").substring(0, 8);
    }
}
