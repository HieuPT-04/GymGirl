package com.gymgirl.backend.observability;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.actuate.observability.AutoConfigureObservability;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureObservability
@ActiveProfiles("prod")
@Testcontainers
class ProductionActuatorIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    MockMvc mockMvc;

    @DynamicPropertySource
    static void configureApplication(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("app.jwt.issuer", () -> "gym-girl-test");
        registry.add(
                "app.jwt.secret",
                () -> "test-secret-with-at-least-thirty-two-characters"
        );
        registry.add(
                "app.cors.allowed-origins[0]",
                () -> "https://admin.example.com"
        );
        registry.add("app.scheduler.enabled", () -> false);
    }

    @Test
    void exposesOnlyProductionSafeActuatorEndpoints() throws Exception {
        mockMvc.perform(get("/actuator/health/liveness"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/actuator/health/readiness"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/actuator/prometheus").with(jwt()))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/plain"));
        mockMvc.perform(get("/actuator/env").with(jwt()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/actuator/beans").with(jwt()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/actuator/heapdump").with(jwt()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/actuator/mappings").with(jwt()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/actuator/configprops").with(jwt()))
                .andExpect(status().isNotFound());
    }
}
