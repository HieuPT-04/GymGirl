package com.gymgirl.backend.booking.repository;

import com.gymgirl.backend.booking.entity.BookingRescheduleRequest;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingRescheduleRequestRepository
        extends JpaRepository<BookingRescheduleRequest, UUID> {

    Optional<BookingRescheduleRequest>
            findByOriginalBookingIdAndIdempotencyKey(
                    UUID originalBookingId,
                    String idempotencyKey
            );
}
