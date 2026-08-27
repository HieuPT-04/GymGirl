package com.gymgirl.backend.booking.repository;

import com.gymgirl.backend.booking.entity.BookingCreateRequest;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingCreateRequestRepository
        extends JpaRepository<BookingCreateRequest, UUID> {

    Optional<BookingCreateRequest> findByCustomerIdAndIdempotencyKey(
            UUID customerId,
            String idempotencyKey
    );
}
