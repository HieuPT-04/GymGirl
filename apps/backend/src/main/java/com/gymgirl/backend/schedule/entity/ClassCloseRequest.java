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
@Table(name = "class_close_requests")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ClassCloseRequest {

    @Id
    UUID id;

    @Column(name = "class_session_id", nullable = false, unique = true)
    UUID classSessionId;

    @Column(name = "idempotency_key", nullable = false, length = 100)
    String idempotencyKey;

    @Column(name = "completed_count", nullable = false)
    int completedCount;

    @Column(name = "no_show_count", nullable = false)
    int noShowCount;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public ClassCloseRequest(
            UUID id,
            UUID classSessionId,
            String idempotencyKey,
            int completedCount,
            int noShowCount,
            Instant createdAt
    ) {
        this.id = id;
        this.classSessionId = classSessionId;
        this.idempotencyKey = idempotencyKey;
        this.completedCount = completedCount;
        this.noShowCount = noShowCount;
        this.createdAt = createdAt;
    }
}
