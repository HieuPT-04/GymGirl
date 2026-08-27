package com.gymgirl.backend.retention.entity;

import com.gymgirl.backend.retention.model.FollowUpResult;
import com.gymgirl.backend.retention.model.FollowUpType;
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
@Table(name = "customer_follow_ups")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CustomerFollowUp {

    @Id
    UUID id;

    @Column(name = "retention_case_id", nullable = false)
    UUID retentionCaseId;

    @Column(name = "customer_id", nullable = false)
    UUID customerId;

    @Column(name = "staff_id", nullable = false)
    UUID staffId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    FollowUpType type;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    FollowUpResult result;

    @Column(columnDefinition = "TEXT")
    String note;

    @Column(name = "next_follow_up_at")
    Instant nextFollowUpAt;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public CustomerFollowUp(
            UUID id,
            UUID retentionCaseId,
            UUID customerId,
            UUID staffId,
            FollowUpType type,
            FollowUpResult result,
            String note,
            Instant nextFollowUpAt,
            Instant now
    ) {
        this.id = id;
        this.retentionCaseId = retentionCaseId;
        this.customerId = customerId;
        this.staffId = staffId;
        this.type = type;
        this.result = result;
        this.note = note;
        this.nextFollowUpAt = nextFollowUpAt;
        this.createdAt = now;
    }
}
