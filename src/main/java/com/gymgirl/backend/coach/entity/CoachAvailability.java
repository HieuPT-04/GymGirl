package com.gymgirl.backend.coach.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
@Table(name = "coach_availabilities")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CoachAvailability {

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

    @Column(name = "created_by", nullable = false)
    UUID createdBy;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Version
    long version;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public CoachAvailability(
            UUID id,
            UUID coachId,
            UUID branchId,
            Instant startsAt,
            Instant endsAt,
            UUID createdBy,
            Instant now
    ) {
        this.id = id;
        this.coachId = coachId;
        this.branchId = branchId;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
        this.createdBy = createdBy;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public void update(Instant startsAt, Instant endsAt, Instant now) {
        this.startsAt = startsAt;
        this.endsAt = endsAt;
        this.updatedAt = now;
    }
}
