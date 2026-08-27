package com.gymgirl.backend.booking.entity;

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
@Table(name = "booking_create_requests")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class BookingCreateRequest {

    @Id
    UUID id;

    @Column(name = "customer_id", nullable = false)
    UUID customerId;

    @Column(name = "booking_id", nullable = false)
    UUID bookingId;

    @Column(name = "idempotency_key", nullable = false, length = 100)
    String idempotencyKey;

    @Column(name = "target_starts_at", nullable = false)
    Instant targetStartsAt;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public BookingCreateRequest(
            UUID id,
            UUID customerId,
            UUID bookingId,
            String idempotencyKey,
            Instant targetStartsAt,
            Instant createdAt
    ) {
        this.id = id;
        this.customerId = customerId;
        this.bookingId = bookingId;
        this.idempotencyKey = idempotencyKey;
        this.targetStartsAt = targetStartsAt;
        this.createdAt = createdAt;
    }
}
