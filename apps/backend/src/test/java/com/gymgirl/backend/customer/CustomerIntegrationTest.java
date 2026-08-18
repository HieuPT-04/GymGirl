package com.gymgirl.backend.customer;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Testcontainers
class CustomerIntegrationTest {

    private static final UUID DEFAULT_BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID OWNER_ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000301");
    private static final UUID USER_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000501");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    MockMvc mockMvc;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @Autowired
    ObjectMapper objectMapper;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @BeforeEach
    void createUserAccount() {
        jdbcTemplate.update(
                """
                INSERT INTO user_accounts (id, normalized_phone, status)
                VALUES (?, '0900000501', 'ACTIVE')
                ON CONFLICT (id) DO NOTHING
                """,
                USER_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO user_roles (user_id, role_id)
                SELECT ?, id FROM roles WHERE code = 'USER'
                ON CONFLICT DO NOTHING
                """,
                USER_ID
        );
    }

    @Test
    void adminCreatesCustomerWithNormalizedPhoneAndMaskedAudit() throws Exception {
        UUID customerId = createCustomer(
                "+84 901 230 601",
                "Ngọc Anh 601",
                "Đau lưng nhẹ"
        );

        String phone = jdbcTemplate.queryForObject(
                """
                SELECT account.normalized_phone
                FROM customers customer
                JOIN user_accounts account ON account.id = customer.user_account_id
                WHERE customer.id = ?
                """,
                String.class,
                customerId
        );
        String auditState = jdbcTemplate.queryForObject(
                """
                SELECT after_state::text
                FROM audit_logs
                WHERE target_id = ? AND action = 'CUSTOMER_CREATED'
                """,
                String.class,
                customerId.toString()
        );

        assertThat(phone).isEqualTo("0901230601");
        assertThat(auditState)
                .contains("[REDACTED]")
                .doesNotContain("0901230601")
                .doesNotContain("Đau lưng nhẹ");
    }

    @Test
    void rejectsDuplicateNormalizedPhone() throws Exception {
        createCustomer("0901230602", "Khách 602", null);

        mockMvc.perform(post("/customers")
                        .with(adminJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createRequest("+84 901 230 602", "Trùng số", null)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PHONE_ALREADY_REGISTERED"));
    }

    @Test
    void adminSearchesUpdatesAndDeactivatesCustomer() throws Exception {
        UUID customerId = createCustomer("0901230603", "Ngọc Anh 603", null);

        mockMvc.perform(patch("/customers/{id}", customerId)
                        .with(adminJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Ngọc Anh Đã Sửa",
                                  "status": "INACTIVE",
                                  "reason": "Khách tạm dừng"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fullName").value("Ngọc Anh Đã Sửa"))
                .andExpect(jsonPath("$.data.status").value("INACTIVE"));

        mockMvc.perform(get("/customers")
                        .with(adminJwt())
                        .param("branchId", DEFAULT_BRANCH_ID.toString())
                        .param("query", "Đã Sửa")
                        .param("status", "INACTIVE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].id")
                        .value(customerId.toString()));

        String accountStatus = jdbcTemplate.queryForObject(
                """
                SELECT account.status
                FROM customers customer
                JOIN user_accounts account ON account.id = customer.user_account_id
                WHERE customer.id = ?
                """,
                String.class,
                customerId
        );
        Integer statusAuditCount = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM audit_logs
                WHERE target_id = ? AND action = 'CUSTOMER_STATUS_CHANGED'
                """,
                Integer.class,
                customerId.toString()
        );

        assertThat(accountStatus).isEqualTo("INACTIVE");
        assertThat(statusAuditCount).isEqualTo(1);
    }

    @Test
    void userCannotCreateOrReadCustomers() throws Exception {
        mockMvc.perform(post("/customers")
                        .with(jwt().jwt(token -> token.subject(USER_ID.toString())))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createRequest("0901230604", "Khách 604", null)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));

        UUID customerId = createCustomer("0901230605", "Khách 605", null);
        mockMvc.perform(get("/customers/{id}", customerId)
                        .with(jwt().jwt(token -> token.subject(USER_ID.toString()))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    }

    private UUID createCustomer(String phone, String fullName, String healthNote)
            throws Exception {
        MvcResult result = mockMvc.perform(post("/customers")
                        .with(adminJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createRequest(phone, fullName, healthNote)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.phone").isNotEmpty())
                .andReturn();
        JsonNode response = objectMapper.readTree(result.getResponse().getContentAsString());
        return UUID.fromString(response.path("data").path("id").asText());
    }

    private String createRequest(String phone, String fullName, String healthNote)
            throws Exception {
        return objectMapper.writeValueAsString(objectMapper.createObjectNode()
                .put("branchId", DEFAULT_BRANCH_ID.toString())
                .put("phone", phone)
                .put("fullName", fullName)
                .put("healthNote", healthNote));
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor adminJwt() {
        return jwt().jwt(token -> token.subject(OWNER_ADMIN_ID.toString()));
    }
}
