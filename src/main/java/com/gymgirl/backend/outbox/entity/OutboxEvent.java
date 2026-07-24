package com.gymgirl.backend.outbox.entity;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "outbox_events")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class OutboxEvent {

    @Id
    UUID id;

    @Column(name = "event_key", nullable = false, unique = true, length = 150)
    String eventKey;

    @Column(name = "event_type", nullable = false, length = 100)
    String eventType;

    @Column(name = "aggregate_type", nullable = false, length = 100)
    String aggregateType;

    @Column(name = "aggregate_id", nullable = false)
    UUID aggregateId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    JsonNode payload;

    @Column(nullable = false, length = 20)
    String status;

    @Column(nullable = false)
    int attempts;

    @Column(name = "available_at", nullable = false)
    Instant availableAt;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public OutboxEvent(
            UUID id,
            String eventKey,
            String eventType,
            String aggregateType,
            UUID aggregateId,
            JsonNode payload,
            Instant now
    ) {
        this.id = id;
        this.eventKey = eventKey;
        this.eventType = eventType;
        this.aggregateType = aggregateType;
        this.aggregateId = aggregateId;
        this.payload = payload;
        this.status = "PENDING";
        this.attempts = 0;
        this.availableAt = now;
        this.createdAt = now;
    }
}
