package com.gymgirl.backend.schedule.repository;

import com.gymgirl.backend.schedule.entity.SupplementalClassCreateRequest;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupplementalClassCreateRequestRepository
        extends JpaRepository<SupplementalClassCreateRequest, UUID> {

    Optional<SupplementalClassCreateRequest>
            findByScheduleWeekIdAndIdempotencyKey(
                    UUID scheduleWeekId,
                    String idempotencyKey
            );
}
