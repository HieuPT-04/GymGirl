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
@Table(name = "booking_reschedule_requests")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class BookingRescheduleRequest {

    @Id
    UUID id;

    @Column(name = "original_booking_id", nullable = false)
    UUID originalBookingId;

    @Column(name = "result_booking_id", nullable = false)
    UUID resultBookingId;

    @Column(name = "idempotency_key", nullable = false, length = 100)
    String idempotencyKey;

    @Column(name = "target_starts_at", nullable = false)
    Instant targetStartsAt;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public BookingRescheduleRequest(
            UUID id,
            UUID originalBookingId,
            UUID resultBookingId,
            String idempotencyKey,
            Instant targetStartsAt,
            Instant createdAt
    ) {
        this.id = id;
        this.originalBookingId = originalBookingId;
        this.resultBookingId = resultBookingId;
        this.idempotencyKey = idempotencyKey;
        this.targetStartsAt = targetStartsAt;
        this.createdAt = createdAt;
    }
}
