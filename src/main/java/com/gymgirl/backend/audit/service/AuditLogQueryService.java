package com.gymgirl.backend.audit.service;

import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.dto.response.AuditLogResponse;
import com.gymgirl.backend.audit.entity.AuditLog;
import com.gymgirl.backend.audit.repository.AuditLogRepository;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuditLogQueryService {

    private final AuditLogRepository auditLogRepository;
    private final AccessControlService accessControlService;

    @Transactional(readOnly = true)
    public List<AuditLogResponse> list(UUID actorId, UUID branchId) {
        accessControlService.requireAdminBranchAccess(actorId, branchId);
        return auditLogRepository
                .findTop100ByBranchIdOrderByCreatedAtDesc(branchId)
                .stream()
                .map(this::response)
                .toList();
    }

    private AuditLogResponse response(AuditLog auditLog) {
        return new AuditLogResponse(
                auditLog.getId(),
                auditLog.getActorId(),
                auditLog.getBranchId(),
                auditLog.getAction(),
                auditLog.getTargetType(),
                auditLog.getTargetId(),
                auditLog.getBeforeState(),
                auditLog.getAfterState(),
                auditLog.getReason(),
                auditLog.getCreatedAt()
        );
    }
}
