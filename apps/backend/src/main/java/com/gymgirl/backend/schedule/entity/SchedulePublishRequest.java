package com.gymgirl.backend.schedule.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "schedule_publish_requests")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SchedulePublishRequest {

    @Id
    UUID id;

    @Column(name = "schedule_week_id", nullable = false)
    UUID scheduleWeekId;

    @Column(name = "idempotency_key", nullable = false, length = 100)
    String idempotencyKey;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public SchedulePublishRequest(
            UUID id,
            UUID scheduleWeekId,
            String idempotencyKey,
            Instant createdAt
    ) {
        this.id = id;
        this.scheduleWeekId = scheduleWeekId;
        this.idempotencyKey = idempotencyKey;
        this.createdAt = createdAt;
    }
}
