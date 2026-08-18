package com.gymgirl.backend.audit.service;

import com.gymgirl.backend.audit.entity.AuditLog;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.repository.AuditLogRepository;
import com.gymgirl.backend.observability.SensitiveDataMasker;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;
    private final SensitiveDataMasker sensitiveDataMasker;

    @Transactional
    public AuditLog append(AuditEvent event) {
        validate(event);
        AuditLog auditLog = new AuditLog(
                UUID.randomUUID(),
                event.actorId(),
                event.branchId(),
                event.action(),
                event.targetType(),
                event.targetId(),
                sensitiveDataMasker.mask(event.beforeState()),
                sensitiveDataMasker.mask(event.afterState()),
                event.reason(),
                Instant.now()
        );
        return auditLogRepository.save(auditLog);
    }

    private void validate(AuditEvent event) {
        Objects.requireNonNull(event, "event must not be null");
        if (!StringUtils.hasText(event.action())
                || !StringUtils.hasText(event.targetType())
                || !StringUtils.hasText(event.targetId())) {
            throw new IllegalArgumentException(
                    "action, targetType and targetId must not be blank"
            );
        }
    }
}
