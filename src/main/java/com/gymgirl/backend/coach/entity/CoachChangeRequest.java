package com.gymgirl.backend.coach.entity;

import com.gymgirl.backend.coach.model.CoachChangeRequestStatus;
import com.gymgirl.backend.coach.model.CoachChangeRequestType;
import com.gymgirl.backend.coach.model.EmploymentType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "coach_change_requests")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CoachChangeRequest {

    @Id
    UUID id;

    @Column(name = "coach_id", nullable = false)
    UUID coachId;

    @Column(name = "branch_id", nullable = false)
    UUID branchId;

    @Enumerated(EnumType.STRING)
    @Column(name = "request_type", nullable = false, length = 30)
    CoachChangeRequestType requestType;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_employment_type", length = 20)
    EmploymentType targetEmploymentType;

    @Column(name = "starts_at")
    Instant startsAt;

    @Column(name = "ends_at")
    Instant endsAt;

    @Column(nullable = false, length = 500)
    String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    CoachChangeRequestStatus status;

    @Column(name = "reviewed_by")
    UUID reviewedBy;

    @Column(name = "reviewed_at")
    Instant reviewedAt;

    @Column(name = "review_reason", length = 500)
    String reviewReason;

    @Version
    long version;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public CoachChangeRequest(
            UUID id,
            UUID coachId,
            UUID branchId,
            CoachChangeRequestType requestType,
            EmploymentType targetEmploymentType,
            Instant startsAt,
            Instant endsAt,
            String reason,
            Instant now
    ) {
        this.id = id;
        this.coachId = coachId;
        this.branchId = branchId;
        this.requestType = requestType;
        this.targetEmploymentType = targetEmploymentType;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
        this.reason = reason;
        this.status = CoachChangeRequestStatus.PENDING;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public void review(
            CoachChangeRequestStatus decision,
            UUID reviewerId,
            String reviewReason,
            Instant now
    ) {
        if (status != CoachChangeRequestStatus.PENDING
                || decision == CoachChangeRequestStatus.PENDING) {
            throw new IllegalStateException("Request cannot be reviewed");
        }
        status = decision;
        reviewedBy = reviewerId;
        reviewedAt = now;
        this.reviewReason = reviewReason;
        updatedAt = now;
    }
}
