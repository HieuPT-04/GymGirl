package com.gymgirl.backend.config;

import com.gymgirl.backend.config.properties.CorsProperties;
import com.gymgirl.backend.security.RestSecurityExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = SecurityTestController.class,
        properties = "app.cors.allowed-origins=http://localhost:5173"
)
@Import({SecurityConfig.class, RestSecurityExceptionHandler.class})
@EnableConfigurationProperties(CorsProperties.class)
@ActiveProfiles("security-test")
class SecurityConfigTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    JwtDecoder jwtDecoder;

    @Test
    void allowsPublicAuthenticationEndpoint() throws Exception {
        mockMvc.perform(post("/auth/otp/request"))
                .andExpect(status().isOk());
    }

    @Test
    void rejectsAnonymousPrivateRequestWithJsonResponse() throws Exception {
        mockMvc.perform(get("/test/private").header("X-Request-ID", "request-123"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.path").value("/test/private"))
                .andExpect(jsonPath("$.timestamp").isNotEmpty())
                .andExpect(jsonPath("$.requestId").value("request-123"))
                .andExpect(header().string("X-Request-ID", "request-123"));
    }

    @Test
    void allowsAuthenticatedPrivateRequest() throws Exception {
        mockMvc.perform(get("/test/private").with(user("admin")))
                .andExpect(status().isOk());
    }

    @Test
    void allowsConfiguredCorsOrigin() throws Exception {
        mockMvc.perform(options("/auth/otp/request")
                        .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
                .andExpect(status().isOk())
                .andExpect(header().string(
                        HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN,
                        "http://localhost:5173"
                ));
    }
}
