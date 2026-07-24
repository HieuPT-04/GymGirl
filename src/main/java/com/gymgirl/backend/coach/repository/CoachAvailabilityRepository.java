package com.gymgirl.backend.coach.repository;

import com.gymgirl.backend.coach.entity.CoachAvailability;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CoachAvailabilityRepository
        extends JpaRepository<CoachAvailability, UUID> {

    boolean existsByCoachIdAndStartsAtLessThanAndEndsAtGreaterThan(
            UUID coachId,
            Instant endsAt,
            Instant startsAt
    );

    boolean existsByCoachIdAndIdNotAndStartsAtLessThanAndEndsAtGreaterThan(
            UUID coachId,
            UUID id,
            Instant endsAt,
            Instant startsAt
    );

    List<CoachAvailability>
            findAllByCoachIdAndStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAsc(
                    UUID coachId,
                    Instant to,
                    Instant from
            );
}
