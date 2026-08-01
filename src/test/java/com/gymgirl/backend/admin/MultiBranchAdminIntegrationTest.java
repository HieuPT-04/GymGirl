package com.gymgirl.backend.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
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
class MultiBranchAdminIntegrationTest {

    private static final UUID DEFAULT_BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID OWNER_ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000301");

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
    void ownerCreatesBranchAndLimitedAdminCannotCrossBranchOrEscalate()
            throws Exception {
        MvcResult branchResult = mockMvc.perform(post("/admin/branches")
                        .with(jwt().jwt(token ->
                                token.subject(OWNER_ADMIN_ID.toString())))
                        .contentType("application/json")
                        .content("""
                                {
                                  "code": "DISTRICT_7",
                                  "name": "Gym Girl Quận 7",
                                  "address": "Quận 7, TP.HCM",
                                  "phone": "0901234567"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.code").value("DISTRICT_7"))
                .andReturn();
        UUID secondBranchId = responseDataId(branchResult);

        mockMvc.perform(post("/admin/accounts")
                        .with(jwt().jwt(token ->
                                token.subject(OWNER_ADMIN_ID.toString())))
                        .contentType("application/json")
                        .content("""
                                {
                                  "phone": "0912345678",
                                  "branchIds": ["%s"],
                                  "permissions": ["MANAGE_ADMINS"]
                                }
                                """.formatted(secondBranchId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.phone").value("0912345678"))
                .andExpect(jsonPath("$.data.branchIds[0]")
                        .value(secondBranchId.toString()));

        UUID limitedAdminId = jdbcTemplate.queryForObject(
                """
                SELECT id FROM user_accounts
                WHERE normalized_phone = '0912345678'
                """,
                UUID.class
        );

        mockMvc.perform(get("/admin/branches")
                        .with(jwt().jwt(token ->
                                token.subject(limitedAdminId.toString()))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));

        mockMvc.perform(get("/admin/reports")
                        .with(jwt().jwt(token ->
                                token.subject(limitedAdminId.toString())))
                        .param("branchId", DEFAULT_BRANCH_ID.toString())
                        .param("from", LocalDate.now().minusDays(7).toString())
                        .param("to", LocalDate.now().toString()))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/admin/reports")
                        .with(jwt().jwt(token ->
                                token.subject(limitedAdminId.toString())))
                        .param("branchId", secondBranchId.toString())
                        .param("from", LocalDate.now().minusDays(7).toString())
                        .param("to", LocalDate.now().toString()))
                .andExpect(status().isOk());

        mockMvc.perform(post("/admin/accounts")
                        .with(jwt().jwt(token ->
                                token.subject(limitedAdminId.toString())))
                        .contentType("application/json")
                        .content("""
                                {
                                  "phone": "0912345679",
                                  "branchIds": ["%s"],
                                  "permissions": ["VIEW_ALL_BRANCHES"]
                                }
                                """.formatted(secondBranchId)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message")
                        .value("Không thể cấp quyền cao hơn quyền hiện có"));

        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM user_accounts
                WHERE normalized_phone = '0912345679'
                """,
                Integer.class
        )).isZero();
        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM audit_logs
                WHERE action IN (
                    'BRANCH_CREATED',
                    'ADMIN_CREATED',
                    'ADMIN_PERMISSIONS_ASSIGNED',
                    'ADMIN_BRANCH_ACCESS_ASSIGNED'
                )
                """,
                Integer.class
        )).isEqualTo(4);

        mockMvc.perform(get("/admin/branches")
                        .with(jwt().jwt(token ->
                                token.subject(OWNER_ADMIN_ID.toString()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));
    }

    private UUID responseDataId(MvcResult result) throws Exception {
        JsonNode response = objectMapper.readTree(
                result.getResponse().getContentAsString()
        );
        return UUID.fromString(response.path("data").path("id").asText());
    }
}
