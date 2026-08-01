package com.gymgirl.backend.audit.repository;

import com.gymgirl.backend.audit.entity.AuditLog;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.repository.Repository;

public interface AuditLogRepository extends Repository<AuditLog, UUID> {

    AuditLog save(AuditLog auditLog);

    Optional<AuditLog> findById(UUID id);

    List<AuditLog> findTop100ByBranchIdOrderByCreatedAtDesc(UUID branchId);
}
