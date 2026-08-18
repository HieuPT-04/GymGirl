package com.gymgirl.backend.booking.entity;

import com.gymgirl.backend.booking.model.SessionLedgerStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "session_ledgers")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SessionLedger {

    @Id
    UUID id;

    @Column(name = "class_session_id", nullable = false)
    UUID classSessionId;

    @Column(name = "booking_id", nullable = false, unique = true)
    UUID bookingId;

    @Column(name = "customer_package_id", nullable = false)
    UUID customerPackageId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    SessionLedgerStatus status;

    @Column(name = "applied_at", nullable = false)
    Instant appliedAt;

    @Column(name = "reversed_at")
    Instant reversedAt;

    public SessionLedger(
            UUID id,
            UUID classSessionId,
            UUID bookingId,
            UUID customerPackageId,
            Instant now
    ) {
        this.id = id;
        this.classSessionId = classSessionId;
        this.bookingId = bookingId;
        this.customerPackageId = customerPackageId;
        this.status = SessionLedgerStatus.APPLIED;
        this.appliedAt = now;
    }

    public void apply(Instant now) {
        status = SessionLedgerStatus.APPLIED;
        appliedAt = now;
        reversedAt = null;
    }

    public void reverse(Instant now) {
        status = SessionLedgerStatus.REVERSED;
        reversedAt = now;
    }
}
