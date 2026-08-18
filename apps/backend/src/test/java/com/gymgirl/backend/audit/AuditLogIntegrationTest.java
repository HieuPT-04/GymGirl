package com.gymgirl.backend.audit;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.audit.entity.AuditLog;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.repository.AuditLogRepository;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.observability.SensitiveDataMasker;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("dev")
@Testcontainers
class AuditLogIntegrationTest {

    private static final UUID DEFAULT_BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID OWNER_ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000301");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    AuditLogService auditLogService;

    @Autowired
    AuditLogRepository auditLogRepository;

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

    @Test
    void appendsMaskedAuditState() {
        AuditLog saved = auditLogService.append(new AuditEvent(
                OWNER_ADMIN_ID,
                DEFAULT_BRANCH_ID,
                "CUSTOMER_CREATED",
                "Customer",
                UUID.randomUUID().toString(),
                null,
                stateWithSensitiveData(),
                "Tạo khách hàng mới"
        ));

        AuditLog found = auditLogRepository.findById(saved.getId()).orElseThrow();

        assertThat(found.getActorId()).isEqualTo(OWNER_ADMIN_ID);
        assertThat(found.getBranchId()).isEqualTo(DEFAULT_BRANCH_ID);
        assertThat(found.getCreatedAt()).isNotNull();
        assertThat(found.getAfterState().path("phone").asText())
                .isEqualTo(SensitiveDataMasker.MASK);
        assertThat(found.getAfterState().path("healthNote").asText())
                .isEqualTo(SensitiveDataMasker.MASK);
        assertThat(found.getAfterState().path("name").asText()).isEqualTo("Ngọc Anh");
    }

    @Test
    void databaseRejectsUpdateAndDelete() {
        AuditLog saved = auditLogService.append(new AuditEvent(
                OWNER_ADMIN_ID,
                DEFAULT_BRANCH_ID,
                "CUSTOMER_UPDATED",
                "Customer",
                UUID.randomUUID().toString(),
                objectMapper.createObjectNode().put("name", "Cũ"),
                objectMapper.createObjectNode().put("name", "Mới"),
                "Cập nhật hồ sơ"
        ));

        assertThatThrownBy(() -> jdbcTemplate.update(
                "UPDATE audit_logs SET reason = 'changed' WHERE id = ?",
                saved.getId()
        )).isInstanceOf(DataAccessException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "DELETE FROM audit_logs WHERE id = ?",
                saved.getId()
        )).isInstanceOf(DataAccessException.class);

        assertThat(auditLogRepository.findById(saved.getId())).isPresent();
    }

    private JsonNode stateWithSensitiveData() {
        return objectMapper.createObjectNode()
                .put("phone", "0901234567")
                .put("healthNote", "Đau lưng")
                .put("name", "Ngọc Anh");
    }
}
