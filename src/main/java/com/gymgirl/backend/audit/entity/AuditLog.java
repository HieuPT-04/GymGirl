package com.gymgirl.backend.audit.entity;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Getter
@Entity
@Immutable
@Table(name = "audit_logs")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AuditLog {

    @Id
    UUID id;

    @Column(name = "actor_id")
    UUID actorId;

    @Column(name = "branch_id")
    UUID branchId;

    @Column(nullable = false, length = 100)
    String action;

    @Column(name = "target_type", nullable = false, length = 100)
    String targetType;

    @Column(name = "target_id", nullable = false, length = 100)
    String targetId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "before_state", columnDefinition = "jsonb")
    JsonNode beforeState;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "after_state", columnDefinition = "jsonb")
    JsonNode afterState;

    @Column(length = 500)
    String reason;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public AuditLog(
            UUID id,
            UUID actorId,
            UUID branchId,
            String action,
            String targetType,
            String targetId,
            JsonNode beforeState,
            JsonNode afterState,
            String reason,
            Instant createdAt
    ) {
        this.id = id;
        this.actorId = actorId;
        this.branchId = branchId;
        this.action = action;
        this.targetType = targetType;
        this.targetId = targetId;
        this.beforeState = beforeState;
        this.afterState = afterState;
        this.reason = reason;
        this.createdAt = createdAt;
    }
}
