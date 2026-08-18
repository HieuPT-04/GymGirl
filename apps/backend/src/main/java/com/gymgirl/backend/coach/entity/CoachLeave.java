package com.gymgirl.backend.coach.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "coach_leaves")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CoachLeave {

    @Id
    UUID id;

    @Column(name = "coach_id", nullable = false)
    UUID coachId;

    @Column(name = "branch_id", nullable = false)
    UUID branchId;

    @Column(name = "starts_at", nullable = false)
    Instant startsAt;

    @Column(name = "ends_at", nullable = false)
    Instant endsAt;

    @Column(nullable = false, length = 500)
    String reason;

    @Column(name = "created_by", nullable = false)
    UUID createdBy;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public CoachLeave(
            UUID id,
            UUID coachId,
            UUID branchId,
            Instant startsAt,
            Instant endsAt,
            String reason,
            UUID createdBy,
            Instant now
    ) {
        this.id = id;
        this.coachId = coachId;
        this.branchId = branchId;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
        this.reason = reason;
        this.createdBy = createdBy;
        this.createdAt = now;
    }
}
