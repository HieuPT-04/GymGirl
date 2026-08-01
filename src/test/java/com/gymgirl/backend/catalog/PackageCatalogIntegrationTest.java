package com.gymgirl.backend.catalog;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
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
class PackageCatalogIntegrationTest {

    private static final UUID UNKNOWN_PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000009999");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    MockMvc mockMvc;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Test
    void authenticatedUserSeesThreeConfiguredPlansInDisplayOrder()
            throws Exception {
        mockMvc.perform(get("/package-plans").with(jwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(3))
                .andExpect(jsonPath("$.data[0].code").value("GROUP_1_TO_5"))
                .andExpect(jsonPath("$.data[0].priceVnd").value(2_600_000))
                .andExpect(jsonPath("$.data[0].capacity").value(5))
                .andExpect(jsonPath("$.data[0].totalSessions").value(12))
                .andExpect(jsonPath("$.data[1].code").value("SMALL_GROUP_1_TO_2"))
                .andExpect(jsonPath("$.data[1].priceVnd").value(3_600_000))
                .andExpect(jsonPath("$.data[1].capacity").value(2))
                .andExpect(jsonPath("$.data[2].code").value("PERSONAL_1_TO_1"))
                .andExpect(jsonPath("$.data[2].priceVnd").value(5_600_000))
                .andExpect(jsonPath("$.data[2].capacity").value(1));
    }

    @Test
    void catalogRequiresAuthenticationAndHidesUnknownPlan() throws Exception {
        mockMvc.perform(get("/package-plans"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/package-plans/{id}", UNKNOWN_PLAN_ID).with(jwt()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PACKAGE_PLAN_NOT_FOUND"));
    }
}
