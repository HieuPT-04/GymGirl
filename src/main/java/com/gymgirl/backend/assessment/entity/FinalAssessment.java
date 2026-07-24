package com.gymgirl.backend.assessment.entity;

import com.gymgirl.backend.assessment.model.FinalAssessmentStatus;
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
@Table(name = "final_assessments")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class FinalAssessment {

    @Id
    UUID id;

    @Column(name = "customer_package_id", nullable = false, unique = true)
    UUID customerPackageId;

    @Column(name = "assigned_coach_id")
    UUID assignedCoachId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    FinalAssessmentStatus status;

    @Column(length = 2000)
    String comment;

    @Column(name = "submitted_by")
    UUID submittedBy;

    @Column(name = "submitted_at")
    Instant submittedAt;

    @Column(name = "reviewed_by")
    UUID reviewedBy;

    @Column(name = "reviewed_at")
    Instant reviewedAt;

    @Column(name = "review_reason", length = 1000)
    String reviewReason;

    @Version
    long version;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public FinalAssessment(
            UUID id,
            UUID customerPackageId,
            UUID assignedCoachId,
            Instant now
    ) {
        this.id = id;
        this.customerPackageId = customerPackageId;
        this.assignedCoachId = assignedCoachId;
        this.status = FinalAssessmentStatus.DRAFT;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public void assign(UUID coachId, Instant now) {
        if (status != FinalAssessmentStatus.DRAFT
                && status != FinalAssessmentStatus.REJECTED) {
            throw new IllegalStateException("Assessment cannot be reassigned");
        }
        assignedCoachId = coachId;
        updatedAt = now;
    }

    public void submit(String comment, UUID actorId, Instant now) {
        if (status != FinalAssessmentStatus.DRAFT
                && status != FinalAssessmentStatus.REJECTED) {
            throw new IllegalStateException("Assessment cannot be submitted");
        }
        this.comment = comment;
        submittedBy = actorId;
        submittedAt = now;
        reviewedBy = null;
        reviewedAt = null;
        reviewReason = null;
        status = FinalAssessmentStatus.SUBMITTED;
        updatedAt = now;
    }

    public void approve(UUID actorId, String reason, Instant now) {
        review(FinalAssessmentStatus.APPROVED, actorId, reason, now);
    }

    public void reject(UUID actorId, String reason, Instant now) {
        review(FinalAssessmentStatus.REJECTED, actorId, reason, now);
    }

    private void review(
            FinalAssessmentStatus result,
            UUID actorId,
            String reason,
            Instant now
    ) {
        if (status != FinalAssessmentStatus.SUBMITTED) {
            throw new IllegalStateException("Assessment is not submitted");
        }
        status = result;
        reviewedBy = actorId;
        reviewedAt = now;
        reviewReason = reason;
        updatedAt = now;
    }
}
