package com.gymgirl.backend.retention.entity;

import com.gymgirl.backend.retention.model.RetentionCaseStatus;
import com.gymgirl.backend.retention.model.RetentionRiskLevel;
import com.gymgirl.backend.retention.model.RetentionRiskType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "retention_cases")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RetentionCase {

    @Id
    UUID id;

    @Column(name = "customer_id", nullable = false)
    UUID customerId;

    @Column(name = "customer_package_id")
    UUID customerPackageId;

    @Column(name = "risk_score", nullable = false)
    int riskScore;

    @Enumerated(EnumType.STRING)
    @Column(name = "risk_level", nullable = false, length = 20)
    RetentionRiskLevel riskLevel;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    RetentionCaseStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "primary_risk_reason", length = 40)
    RetentionRiskType primaryRiskReason;

    @Column(name = "assigned_staff_id")
    UUID assignedStaffId;

    @Column(name = "opened_at", nullable = false)
    Instant openedAt;

    @Column(name = "resolved_at")
    Instant resolvedAt;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public RetentionCase(
            UUID id,
            UUID customerId,
            UUID customerPackageId,
            int riskScore,
            RetentionRiskLevel riskLevel,
            RetentionRiskType primaryRiskReason,
            Instant now
    ) {
        this.id = id;
        this.customerId = customerId;
        this.customerPackageId = customerPackageId;
        this.status = RetentionCaseStatus.OPEN;
        this.openedAt = now;
        this.createdAt = now;
        updateRisk(riskScore, riskLevel, primaryRiskReason, now);
    }

    public void updateRisk(
            int riskScore,
            RetentionRiskLevel riskLevel,
            RetentionRiskType primaryRiskReason,
            Instant now
    ) {
        this.riskScore = riskScore;
        this.riskLevel = riskLevel;
        this.primaryRiskReason = primaryRiskReason;
        this.updatedAt = now;
    }

    public void markInProgress(UUID staffId, Instant now) {
        this.assignedStaffId = staffId;
        if (status == RetentionCaseStatus.OPEN) {
            status = RetentionCaseStatus.IN_PROGRESS;
        }
        this.updatedAt = now;
    }

    public void markRenewed(Instant now) {
        status = RetentionCaseStatus.RENEWED;
        resolvedAt = now;
        updatedAt = now;
    }
}
