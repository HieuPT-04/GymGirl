package com.gymgirl.backend.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Testcontainers
class AuthFlowIntegrationTest {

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

    @BeforeEach
    void clearAuthenticationState() {
        jdbcTemplate.update("DELETE FROM refresh_sessions");
        jdbcTemplate.update("DELETE FROM otp_challenges");
    }

    @Test
    void logsInRefreshesAndRejectsRefreshTokenReuse() throws Exception {
        LoginTokens initial = login("integration-refresh");

        mockMvc.perform(get("/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(initial.accessToken())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.phone").value("0900000000"))
                .andExpect(jsonPath("$.data.roles[0]").value("ADMIN"));

        MvcResult refreshResult = mockMvc.perform(post("/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "refreshToken": "%s",
                                  "deviceId": "integration-refresh"
                                }
                                """.formatted(initial.refreshToken())))
                .andExpect(status().isOk())
                .andReturn();
        LoginTokens replacement = tokensFrom(refreshResult);

        mockMvc.perform(post("/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "refreshToken": "%s",
                                  "deviceId": "integration-refresh"
                                }
                                """.formatted(initial.refreshToken())))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SESSION_REVOKED"));

        mockMvc.perform(get("/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(replacement.accessToken())))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void logoutRevokesCurrentSession() throws Exception {
        LoginTokens tokens = login("integration-logout");

        mockMvc.perform(post("/auth/logout")
                        .header(HttpHeaders.AUTHORIZATION, bearer(tokens.accessToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"refreshToken": "%s"}
                                """.formatted(tokens.refreshToken())))
                .andExpect(status().isOk());

        mockMvc.perform(get("/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(tokens.accessToken())))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsOtpForPhoneNotCreatedByAdmin() throws Exception {
        mockMvc.perform(post("/auth/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "phone": "0912345678",
                                  "deviceId": "unknown-phone"
                                }
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ACCOUNT_NOT_REGISTERED"));
    }

    @Test
    void storesHashedOtpAndLocksChallengeAfterFiveFailures() throws Exception {
        MvcResult challengeResult = requestOtp("integration-invalid-otp");
        String challengeId = responseJson(challengeResult)
                .path("data")
                .path("challengeId")
                .asText();
        String storedHash = jdbcTemplate.queryForObject(
                "SELECT otp_hash FROM otp_challenges WHERE id = ?::uuid",
                String.class,
                challengeId
        );
        assertThat(storedHash).isNotEqualTo("123456").startsWith("$2");

        for (int attempt = 0; attempt < 5; attempt++) {
            verifyOtp(challengeId, "000000", "integration-invalid-otp")
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("OTP_INVALID_OR_EXPIRED"));
        }

        verifyOtp(challengeId, "123456", "integration-invalid-otp")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("OTP_INVALID_OR_EXPIRED"));
    }

    @Test
    void logoutAllRevokesSessionsOnEveryDevice() throws Exception {
        LoginTokens firstDevice = login("integration-device-one");
        jdbcTemplate.update("DELETE FROM otp_challenges");
        LoginTokens secondDevice = login("integration-device-two");

        mockMvc.perform(post("/auth/logout-all")
                        .header(
                                HttpHeaders.AUTHORIZATION,
                                bearer(firstDevice.accessToken())
                        ))
                .andExpect(status().isOk());

        mockMvc.perform(get("/me")
                        .header(
                                HttpHeaders.AUTHORIZATION,
                                bearer(firstDevice.accessToken())
                        ))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/me")
                        .header(
                                HttpHeaders.AUTHORIZATION,
                                bearer(secondDevice.accessToken())
                        ))
                .andExpect(status().isUnauthorized());
    }

    private LoginTokens login(String deviceId) throws Exception {
        MvcResult challengeResult = requestOtp(deviceId);
        JsonNode challenge = responseJson(challengeResult);
        String challengeId = challenge.path("data").path("challengeId").asText();

        MvcResult verifyResult = verifyOtp(challengeId, "123456", deviceId)
                .andExpect(status().isOk())
                .andReturn();
        return tokensFrom(verifyResult);
    }

    private MvcResult requestOtp(String deviceId) throws Exception {
        return mockMvc.perform(post("/auth/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "phone": "0900000000",
                                  "deviceId": "%s"
                                }
                                """.formatted(deviceId)))
                .andExpect(status().isOk())
                .andReturn();
    }

    private org.springframework.test.web.servlet.ResultActions verifyOtp(
            String challengeId,
            String code,
            String deviceId
    ) throws Exception {
        return mockMvc.perform(post("/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "challengeId": "%s",
                                  "code": "%s",
                                  "deviceId": "%s"
                                }
                                """.formatted(challengeId, code, deviceId)));
    }

    private LoginTokens tokensFrom(MvcResult result) throws Exception {
        JsonNode data = responseJson(result).path("data");
        return new LoginTokens(
                data.path("accessToken").asText(),
                data.path("refreshToken").asText()
        );
    }

    private JsonNode responseJson(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsByteArray());
    }

    private String bearer(String accessToken) {
        return "Bearer " + accessToken;
    }

    private record LoginTokens(String accessToken, String refreshToken) {
    }
}
