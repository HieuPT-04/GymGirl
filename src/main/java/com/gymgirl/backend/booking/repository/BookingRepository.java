package com.gymgirl.backend.booking.repository;

import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.model.BookingStatus;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    boolean existsByCustomerIdAndStatusInAndStartsAtLessThanAndEndsAtGreaterThan(
            UUID customerId,
            Collection<BookingStatus> statuses,
            Instant endsAt,
            Instant startsAt
    );

    List<Booking> findAllByCustomerIdOrderByStartsAtDesc(UUID customerId);
}
