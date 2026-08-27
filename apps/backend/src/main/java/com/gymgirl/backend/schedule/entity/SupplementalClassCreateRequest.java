package com.gymgirl.backend.schedule.entity;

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
@Table(name = "supplemental_class_create_requests")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SupplementalClassCreateRequest {

    @Id
    UUID id;

    @Column(name = "schedule_week_id", nullable = false)
    UUID scheduleWeekId;

    @Column(name = "class_session_id", nullable = false)
    UUID classSessionId;

    @Column(name = "idempotency_key", nullable = false, length = 100)
    String idempotencyKey;

    @Column(name = "starts_at", nullable = false)
    Instant startsAt;

    @Column(name = "coach_id", nullable = false)
    UUID coachId;

    @Column(name = "plan_code", nullable = false, length = 50)
    String planCode;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public SupplementalClassCreateRequest(
            UUID id,
            UUID scheduleWeekId,
            UUID classSessionId,
            String idempotencyKey,
            Instant startsAt,
            UUID coachId,
            String planCode,
            Instant createdAt
    ) {
        this.id = id;
        this.scheduleWeekId = scheduleWeekId;
        this.classSessionId = classSessionId;
        this.idempotencyKey = idempotencyKey;
        this.startsAt = startsAt;
        this.coachId = coachId;
        this.planCode = planCode;
        this.createdAt = createdAt;
    }
}
