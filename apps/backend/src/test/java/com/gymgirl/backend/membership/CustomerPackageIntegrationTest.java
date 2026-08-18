package com.gymgirl.backend.membership;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;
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
import org.springframework.test.web.servlet.MvcResult;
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
@Testcontainers
class CustomerPackageIntegrationTest {

    private static final UUID DEFAULT_BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID OWNER_ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000301");
    private static final UUID GROUP_PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000001501");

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
    void createsAtomicPackageAndReturnsCalculatedBmi() throws Exception {
        UUID customerId = createCustomer("0911000001");

        MvcResult result = createPackage(
                customerId,
                "package-create-001",
                2_600_000
        ).andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.totalSessions").value(12))
                .andExpect(jsonPath("$.data.completedSessions").value(0))
                .andExpect(jsonPath("$.data.remainingSessions").value(12))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andExpect(jsonPath("$.data.initialMeasurement.bmi").value(25.0))
                .andReturn();

        UUID packageId = UUID.fromString(response(result).path("data").path("id").asText());
        assertThat(count("customer_packages", packageId)).isEqualTo(1);
        assertThat(countByPackage("payments", packageId)).isEqualTo(1);
        assertThat(countByPackage("package_measurements", packageId)).isEqualTo(1);
        assertThat(countByPackage("training_goals", packageId)).isEqualTo(1);
        assertThat(countAudit(packageId, "CUSTOMER_PACKAGE_CREATED")).isEqualTo(1);

        mockMvc.perform(get("/customers/{id}/packages", customerId).with(adminJwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(packageId.toString()));
    }

    @Test
    void sameIdempotencyKeyReturnsOriginalPackageWithoutDuplicates()
            throws Exception {
        UUID customerId = createCustomer("0911000002");
        String key = "package-create-002";

        UUID firstId = UUID.fromString(response(
                createPackage(customerId, key, 2_600_000)
                        .andExpect(status().isCreated())
                        .andReturn()
        ).path("data").path("id").asText());
        UUID repeatedId = UUID.fromString(response(
                createPackage(customerId, key, 2_600_000)
                        .andExpect(status().isCreated())
                        .andReturn()
        ).path("data").path("id").asText());

        assertThat(repeatedId).isEqualTo(firstId);
        assertThat(countByCustomer("customer_packages", customerId)).isEqualTo(1);
        assertThat(countByPackage("payments", firstId)).isEqualTo(1);
        assertThat(countAudit(firstId, "CUSTOMER_PACKAGE_CREATED")).isEqualTo(1);
    }

    @Test
    void rejectsWrongPaymentAndRollsBackAllPackageRecords() throws Exception {
        UUID customerId = createCustomer("0911000003");

        createPackage(customerId, "package-create-003", 1_000_000)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code")
                        .value("PACKAGE_PAYMENT_AMOUNT_MISMATCH"));

        assertThat(countByCustomer("customer_packages", customerId)).isZero();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM payments WHERE customer_id = ?",
                Integer.class,
                customerId
        )).isZero();
    }

    @Test
    void repurchasesAfterCompletionWithoutChangingPackageHistory()
            throws Exception {
        UUID customerId = createCustomer("0911000004");
        UUID completedPackageId = UUID.fromString(response(
                createPackage(customerId, "package-old-004", 2_600_000)
                        .andExpect(status().isCreated())
                        .andReturn()
        ).path("data").path("id").asText());
        jdbcTemplate.update(
                """
                UPDATE customer_packages
                SET completed_sessions = total_sessions,
                    status = 'COMPLETED'
                WHERE id = ?
                """,
                completedPackageId
        );

        String repurchaseKey = "package-repurchase-004";
        MvcResult repurchase = createPackage(
                customerId,
                repurchaseKey,
                2_600_000
        ).andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.completedSessions").value(0))
                .andExpect(jsonPath("$.data.remainingSessions").value(12))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andReturn();
        UUID repurchasedPackageId = UUID.fromString(
                response(repurchase).path("data").path("id").asText()
        );
        UUID repeatedId = UUID.fromString(response(
                createPackage(customerId, repurchaseKey, 2_600_000)
                        .andExpect(status().isCreated())
                        .andReturn()
        ).path("data").path("id").asText());

        assertThat(repeatedId).isEqualTo(repurchasedPackageId);
        assertThat(repurchasedPackageId).isNotEqualTo(completedPackageId);
        assertThat(countByCustomer("customer_packages", customerId)).isEqualTo(2);
        assertThat(countByPackage("payments", completedPackageId)).isEqualTo(1);
        assertThat(countByPackage("payments", repurchasedPackageId)).isEqualTo(1);
        assertThat(countByPackage(
                "package_measurements",
                repurchasedPackageId
        )).isEqualTo(1);
        assertThat(countByPackage(
                "training_goals",
                repurchasedPackageId
        )).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT status FROM customer_packages WHERE id = ?",
                String.class,
                completedPackageId
        )).isEqualTo("COMPLETED");

        mockMvc.perform(get("/customers/{id}/packages", customerId)
                        .with(adminJwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].id")
                        .value(repurchasedPackageId.toString()))
                .andExpect(jsonPath("$.data[1].id")
                        .value(completedPackageId.toString()));
    }

    private org.springframework.test.web.servlet.ResultActions createPackage(
            UUID customerId,
            String idempotencyKey,
            long amountVnd
    ) throws Exception {
        return mockMvc.perform(post("/customers/{id}/packages", customerId)
                .with(adminJwt())
                .header("Idempotency-Key", idempotencyKey)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {
                          "packagePlanId": "%s",
                          "amountVnd": %d,
                          "paymentMethod": "CASH",
                          "paymentReference": "LOCAL-REF-001",
                          "initialMeasurement": {
                            "heightCm": 160.00,
                            "weightKg": 64.00,
                            "bodyFatPercentage": 30.00,
                            "muscleMassKg": 38.00,
                            "visceralFatLevel": 7.00,
                            "bustCm": 88.00,
                            "waistCm": 72.00,
                            "abdomenCm": 80.00,
                            "hipCm": 94.00,
                            "thighCm": 52.00,
                            "armCm": 27.00
                          },
                          "goal": {
                            "targetWeightKg": 58.00,
                            "targetBodyFatPercentage": 26.00,
                            "targetWaistCm": 66.00,
                            "note": "Giảm mỡ và cải thiện sức khỏe"
                          }
                        }
                        """.formatted(GROUP_PLAN_ID, amountVnd)));
    }

    private UUID createCustomer(String phone) {
        UUID accountId = UUID.randomUUID();
        UUID customerId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO user_accounts (id, normalized_phone, status)
                VALUES (?, ?, 'ACTIVE')
                """,
                accountId,
                phone
        );
        jdbcTemplate.update(
                """
                INSERT INTO user_roles (user_id, role_id)
                SELECT ?, id FROM roles WHERE code = 'USER'
                """,
                accountId
        );
        jdbcTemplate.update(
                """
                INSERT INTO customers (
                    id, user_account_id, home_branch_id, full_name, status
                )
                VALUES (?, ?, ?, 'Khách kiểm thử gói', 'ACTIVE')
                """,
                customerId,
                accountId,
                DEFAULT_BRANCH_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO health_profiles (id, customer_id)
                VALUES (?, ?)
                """,
                UUID.randomUUID(),
                customerId
        );
        return customerId;
    }

    private JsonNode response(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsByteArray());
    }

    private int count(String table, UUID packageId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM " + table + " WHERE id = ?",
                Integer.class,
                packageId
        );
    }

    private int countByPackage(String table, UUID packageId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM " + table + " WHERE customer_package_id = ?",
                Integer.class,
                packageId
        );
    }

    private int countByCustomer(String table, UUID customerId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM " + table + " WHERE customer_id = ?",
                Integer.class,
                customerId
        );
    }

    private int countAudit(UUID packageId, String action) {
        return jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM audit_logs
                WHERE target_id = ? AND action = ?
                """,
                Integer.class,
                packageId.toString(),
                action
        );
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor adminJwt() {
        return jwt().jwt(token -> token.subject(OWNER_ADMIN_ID.toString()));
    }
}
