package com.gymgirl.backend.schedule.repository;

import com.gymgirl.backend.schedule.entity.SchedulePublishRequest;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SchedulePublishRequestRepository
        extends JpaRepository<SchedulePublishRequest, UUID> {

    Optional<SchedulePublishRequest>
            findByScheduleWeekIdAndIdempotencyKey(
                    UUID scheduleWeekId,
                    String idempotencyKey
            );
}
