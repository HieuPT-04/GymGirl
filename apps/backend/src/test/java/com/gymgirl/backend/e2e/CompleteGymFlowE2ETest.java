package com.gymgirl.backend.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpHeaders;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles({"prod", "staging"})
@Import(CompleteGymFlowE2ETest.MutableClockConfig.class)
@Testcontainers
class CompleteGymFlowE2ETest {

    private static final UUID BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID GROUP_PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000001501");
    private static final String ADMIN_PHONE = "0900000000";
    private static final String CUSTOMER_PHONE = "0901112233";
    private static final String COACH_PHONE = "0901112244";
    private static final Instant BOOKING_TIME =
            Instant.parse("2026-07-31T08:00:00Z");
    private static final Instant SCHEDULING_TIME =
            Instant.parse("2026-08-02T11:30:00Z");
    private static final Instant SLOT_START =
            Instant.parse("2026-08-03T11:00:00Z");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    MockMvc mockMvc;

    @Autowired
    ObjectMapper objectMapper;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @Autowired
    MutableClock mutableClock;

    @DynamicPropertySource
    static void configureApplication(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add(
                "spring.flyway.locations",
                () -> "classpath:db/migration,classpath:db/staging-migration"
        );
        registry.add("app.jwt.issuer", () -> "gym-girl-staging-test");
        registry.add(
                "app.jwt.secret",
                () -> "staging-test-secret-with-at-least-thirty-two-characters"
        );
        registry.add("app.jwt.access-ttl-minutes", () -> 1_440);
        registry.add(
                "app.cors.allowed-origins[0]",
                () -> "https://admin.gym-girl.local"
        );
        registry.add("app.staging.otp-code", () -> "123456");
    }

    @Test
    void completesFlowAcrossAdminUserAndCoachClients() throws Exception {
        String adminToken = login(ADMIN_PHONE, "e2e-admin");
        JsonNode customer = data(mockMvc.perform(post("/customers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "branchId": "%s",
                                  "phone": "%s",
                                  "fullName": "Ngọc Anh E2E",
                                  "dateOfBirth": "1998-05-20",
                                  "healthNote": "Kiểm thử luồng hoàn chỉnh"
                                }
                                """.formatted(BRANCH_ID, CUSTOMER_PHONE)))
                .andExpect(status().isCreated())
                .andReturn());
        UUID customerId = UUID.fromString(customer.path("id").asText());
        UUID customerAccountId =
                UUID.fromString(customer.path("userAccountId").asText());

        JsonNode customerPackage = data(mockMvc.perform(post(
                                "/customers/{customerId}/packages",
                                customerId
                        )
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .header("Idempotency-Key", "e2e-package")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "packagePlanId": "%s",
                                  "amountVnd": 2600000,
                                  "paymentMethod": "CASH",
                                  "paymentReference": "E2E-PAYMENT",
                                  "initialMeasurement": {
                                    "heightCm": 160,
                                    "weightKg": 65,
                                    "bodyFatPercentage": 30,
                                    "muscleMassKg": 24,
                                    "waistCm": 80
                                  },
                                  "goal": {
                                    "targetWeightKg": 60,
                                    "targetWaistCm": 74,
                                    "note": "Hoàn thành 12 buổi"
                                  }
                                }
                                """.formatted(GROUP_PLAN_ID)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.payment.status").value("PAID"))
                .andReturn());
        UUID customerPackageId =
                UUID.fromString(customerPackage.path("id").asText());

        UUID coachAccountId = UUID.randomUUID();
        UUID coachId = seedCoach(coachAccountId);
        String customerToken = login(CUSTOMER_PHONE, "e2e-user");
        String coachToken = login(COACH_PHONE, "e2e-pt");

        JsonNode booking = data(mockMvc.perform(post("/me/bookings")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customerToken))
                        .header("Idempotency-Key", "e2e-booking")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"startsAt":"%s"}
                                """.formatted(SLOT_START)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("REGISTERED"))
                .andReturn());
        UUID bookingId = UUID.fromString(booking.path("id").asText());
        UUID scheduleWeekId =
                UUID.fromString(booking.path("scheduleWeekId").asText());

        mutableClock.setInstant(SCHEDULING_TIME);
        adminToken = login(ADMIN_PHONE, "e2e-admin-scheduling");
        customerToken = login(CUSTOMER_PHONE, "e2e-user-scheduling");
        coachToken = login(COACH_PHONE, "e2e-pt-scheduling");
        JsonNode sessions = data(mockMvc.perform(post(
                                "/schedule-weeks/{scheduleWeekId}/sessions",
                                scheduleWeekId
                        )
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "startsAt": "%s",
                                  "planCode": "GROUP_1_TO_5",
                                  "planCapacity": 5,
                                  "classCount": 1
                                }
                                """.formatted(SLOT_START)))
                .andExpect(status().isCreated())
                .andReturn());
        UUID classSessionId =
                UUID.fromString(sessions.get(0).path("id").asText());

        mockMvc.perform(put("/class-sessions/{classSessionId}/coach", classSessionId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"coachId":"%s"}
                                """.formatted(coachId)))
                .andExpect(status().isOk());
        mockMvc.perform(post(
                                "/schedule-weeks/{scheduleWeekId}/publish",
                                scheduleWeekId
                        )
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .header("Idempotency-Key", "e2e-publish"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assignedBookingCount").value(1));

        mockMvc.perform(get("/me/bookings")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].customerPackageId")
                        .value(customerPackageId.toString()))
                .andExpect(jsonPath("$.data[0].classSessionId")
                        .value(classSessionId.toString()))
                .andExpect(jsonPath("$.data[0].coachId")
                        .value(coachId.toString()))
                .andExpect(jsonPath("$.data[0].coachName").value("PT E2E"));

        jdbcTemplate.update(
                """
                UPDATE customer_packages
                SET completed_sessions = 11, updated_at = ?
                WHERE id = ?
                """,
                Timestamp.from(SCHEDULING_TIME),
                customerPackageId
        );

        mockMvc.perform(put(
                                "/class-sessions/{classSessionId}/attendance/{bookingId}",
                                classSessionId,
                                bookingId
                        )
                        .header(HttpHeaders.AUTHORIZATION, bearer(coachToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"CHECKED_IN"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CHECKED_IN"));
        mockMvc.perform(post(
                                "/class-sessions/{classSessionId}/close",
                                classSessionId
                        )
                        .header(HttpHeaders.AUTHORIZATION, bearer(coachToken))
                        .header("Idempotency-Key", "e2e-close"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.completedCount").value(1));

        mockMvc.perform(post(
                                "/customer-packages/{customerPackageId}"
                                        + "/final-assessment/submit",
                                customerPackageId
                        )
                        .header(HttpHeaders.AUTHORIZATION, bearer(coachToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "heightCm": 160,
                                  "weightKg": 60,
                                  "bodyFatPercentage": 25,
                                  "muscleMassKg": 26,
                                  "waistCm": 74,
                                  "comment": "Đã hoàn thành 12 buổi"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.data.changes.weightKg").value(-5));
        mockMvc.perform(post(
                                "/customer-packages/{customerPackageId}"
                                        + "/final-assessment/review",
                                customerPackageId
                        )
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "APPROVE",
                                  "reason": "Nghiệm thu E2E"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        assertThat(jdbcTemplate.queryForObject(
                "SELECT status FROM customer_packages WHERE id = ?",
                String.class,
                customerPackageId
        )).isEqualTo("COMPLETED");
        assertThat(jdbcTemplate.queryForObject(
                "SELECT completed_sessions FROM customer_packages WHERE id = ?",
                Integer.class,
                customerPackageId
        )).isEqualTo(12);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM session_ledgers WHERE booking_id = ?",
                Integer.class,
                bookingId
        )).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(DISTINCT action) FROM audit_logs WHERE actor_id IN (?, ?, ?)",
                Integer.class,
                customerAccountId,
                coachAccountId,
                UUID.fromString("00000000-0000-0000-0000-000000000301")
        )).isGreaterThanOrEqualTo(10);
    }

    private UUID seedCoach(UUID accountId) {
        UUID coachId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO user_accounts (id, normalized_phone, status)
                VALUES (?, ?, 'ACTIVE')
                """,
                accountId,
                COACH_PHONE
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
                ) VALUES (?, ?, ?, 'PT E2E', 'FULL_TIME', 'ACTIVE')
                """,
                coachId,
                accountId,
                BRANCH_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO coach_availabilities (
                    id, coach_id, branch_id, starts_at, ends_at, created_by
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                UUID.randomUUID(),
                coachId,
                BRANCH_ID,
                Timestamp.from(SLOT_START),
                Timestamp.from(SLOT_START.plusSeconds(3600)),
                accountId
        );
        return coachId;
    }

    private String login(String phone, String deviceId) throws Exception {
        MvcResult challengeResult = mockMvc.perform(post("/auth/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsBytes(Map.of(
                                "phone", phone,
                                "deviceId", deviceId
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String challengeId = data(challengeResult).path("challengeId").asText();
        MvcResult tokenResult = mockMvc.perform(post("/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsBytes(Map.of(
                                "challengeId", challengeId,
                                "code", "123456",
                                "deviceId", deviceId
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return data(tokenResult).path("accessToken").asText();
    }

    private JsonNode data(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsByteArray())
                .path("data");
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    static final class MutableClock extends Clock {

        private volatile Instant instant = BOOKING_TIME;

        void setInstant(Instant instant) {
            this.instant = instant;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return instant;
        }
    }

    @TestConfiguration
    static class MutableClockConfig {

        @Bean
        @Primary
        MutableClock e2eClock() {
            return new MutableClock();
        }
    }
}
