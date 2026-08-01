package com.gymgirl.backend.schedule;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Testcontainers
class ScheduleWeekIntegrationTest {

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
    void adminGetsCurrentAndNextWeekIdempotently() throws Exception {
        MvcResult first = getScheduleWeeks();
        MvcResult second = getScheduleWeeks();

        JsonNode firstData = body(first).path("data");
        JsonNode secondData = body(second).path("data");
        assertThat(firstData.get(0).path("id").asText())
                .isEqualTo(secondData.get(0).path("id").asText());
        assertThat(firstData.get(1).path("id").asText())
                .isEqualTo(secondData.get(1).path("id").asText());

        mockMvc.perform(get("/schedule-weeks/current")
                        .with(jwt().jwt(token -> token.subject(
                                OWNER_ADMIN_ID.toString()
                        )))
                        .param("branchId", DEFAULT_BRANCH_ID.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.current.id")
                        .value(firstData.get(0).path("id").asText()))
                .andExpect(jsonPath("$.data.next.id")
                        .value(firstData.get(1).path("id").asText()));
    }

    private MvcResult getScheduleWeeks() throws Exception {
        return mockMvc.perform(get("/schedule-weeks")
                        .with(jwt().jwt(token -> token.subject(
                                OWNER_ADMIN_ID.toString()
                        )))
                        .param("branchId", DEFAULT_BRANCH_ID.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].branchId")
                        .value(DEFAULT_BRANCH_ID.toString()))
                .andExpect(jsonPath("$.data[0].weekStart").isNotEmpty())
                .andExpect(jsonPath("$.data[0].status").isNotEmpty())
                .andExpect(jsonPath("$.data[1].customerBookingOpensAt").isNotEmpty())
                .andReturn();
    }

    private JsonNode body(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsByteArray());
    }
}
