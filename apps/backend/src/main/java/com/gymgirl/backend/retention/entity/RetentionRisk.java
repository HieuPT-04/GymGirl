package com.gymgirl.backend.retention.entity;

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
@Table(name = "retention_risks")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RetentionRisk {

    @Id
    UUID id;

    @Column(name = "retention_case_id", nullable = false)
    UUID retentionCaseId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    RetentionRiskType type;

    @Column(nullable = false)
    int score;

    @Column(name = "detected_at", nullable = false)
    Instant detectedAt;

    @Column(name = "resolved_at")
    Instant resolvedAt;

    @Column(length = 1000)
    String metadata;

    public RetentionRisk(
            UUID id,
            UUID retentionCaseId,
            RetentionRiskType type,
            int score,
            String metadata,
            Instant now
    ) {
        this.id = id;
        this.retentionCaseId = retentionCaseId;
        this.type = type;
        this.score = score;
        this.metadata = metadata;
        this.detectedAt = now;
    }
}
