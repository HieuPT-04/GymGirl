package com.gymgirl.backend.coach.repository;

import com.gymgirl.backend.coach.entity.CoachLeave;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CoachLeaveRepository extends JpaRepository<CoachLeave, UUID> {

    boolean existsByCoachIdAndStartsAtLessThanAndEndsAtGreaterThan(
            UUID coachId,
            Instant endsAt,
            Instant startsAt
    );

    List<CoachLeave>
            findAllByCoachIdAndStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAsc(
                    UUID coachId,
                    Instant to,
                    Instant from
            );
}
