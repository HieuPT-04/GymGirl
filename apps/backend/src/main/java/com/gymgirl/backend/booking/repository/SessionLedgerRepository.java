package com.gymgirl.backend.booking.repository;

import com.gymgirl.backend.booking.entity.SessionLedger;
import com.gymgirl.backend.booking.model.SessionLedgerStatus;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SessionLedgerRepository
        extends JpaRepository<SessionLedger, UUID> {

    Optional<SessionLedger> findByBookingId(UUID bookingId);

    List<SessionLedger> findAllByClassSessionIdAndStatusOrderByAppliedAtAsc(
            UUID classSessionId,
            SessionLedgerStatus status
    );
}
