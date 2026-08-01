package com.gymgirl.backend.coach;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Import(CoachIntegrationTest.FixedClockConfig.class)
@Testcontainers
class CoachIntegrationTest {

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

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Test
    void adminCreatesCoachAndCoachManagesNonOverlappingAvailability()
            throws Exception {
        MvcResult createResult = mockMvc.perform(post("/coaches")
                        .with(adminJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "branchId": "%s",
                                  "phone": "0922000001",
                                  "fullName": "PT Lan",
                                  "employmentType": "PART_TIME"
                                }
                                """.formatted(DEFAULT_BRANCH_ID)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.employmentType").value("PART_TIME"))
                .andReturn();
        JsonNode coach = response(createResult).path("data");
        UUID coachId = UUID.fromString(coach.path("id").asText());
        UUID accountId = UUID.fromString(coach.path("userAccountId").asText());

        mockMvc.perform(get("/me/coach").with(jwtFor(accountId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(coachId.toString()));

        String availability = """
                {
                  "startsAt": "2026-07-27T11:00:00Z",
                  "endsAt": "2026-07-27T12:00:00Z"
                }
                """;
        MvcResult availabilityResult = mockMvc.perform(post("/coach-availabilities")
                        .with(jwtFor(accountId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(availability))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.type").value("AVAILABLE"))
                .andReturn();
        UUID availabilityId = UUID.fromString(
                response(availabilityResult).path("data").path("id").asText()
        );

        mockMvc.perform(post("/coach-availabilities")
                        .with(jwtFor(accountId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(availability))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("COACH_AVAILABILITY_OVERLAP"));

        mockMvc.perform(patch("/coach-availabilities/{id}", availabilityId)
                        .with(jwtFor(accountId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "startsAt": "2026-07-27T12:00:00Z",
                                  "endsAt": "2026-07-27T13:00:00Z"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.startsAt")
                        .value("2026-07-27T12:00:00Z"));

        mockMvc.perform(delete("/coach-availabilities/{id}", availabilityId)
                        .with(jwtFor(accountId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.message")
                        .value("Hủy lịch rảnh thành công"));

        mockMvc.perform(delete("/coach-availabilities/{id}", availabilityId)
                        .with(jwtFor(accountId)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code")
                        .value("COACH_AVAILABILITY_NOT_FOUND"));

        mockMvc.perform(post("/coaches/{id}/availabilities", coachId)
                        .with(adminJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "startsAt": "2026-08-03T11:00:00Z",
                                  "endsAt": "2026-08-03T12:00:00Z"
                                }
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/coaches/{id}/availabilities", coachId)
                        .with(adminJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "startsAt": "2026-08-03T11:00:00Z",
                                  "endsAt": "2026-08-03T12:00:00Z",
                                  "overrideReason": "PT báo lịch trễ cho Admin"
                                }
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/coaches/{id}/leaves", coachId)
                        .with(adminJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "startsAt": "2026-07-27T11:30:00Z",
                                  "endsAt": "2026-07-27T12:30:00Z",
                                  "reason": "Nghỉ đã báo Admin"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.type").value("LEAVE"));

        mockMvc.perform(get("/coaches/{id}/schedule", coachId)
                        .with(jwtFor(accountId))
                        .param("from", "2026-07-27T00:00:00Z")
                        .param("to", "2026-07-28T00:00:00Z"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));
    }

    private JsonNode response(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsByteArray());
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor adminJwt() {
        return jwtFor(OWNER_ADMIN_ID);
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
        Clock coachTestClock() {
            return Clock.fixed(
                    Instant.parse("2026-07-20T01:00:00Z"),
                    ZoneOffset.UTC
            );
        }
    }
}
