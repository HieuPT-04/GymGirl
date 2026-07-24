package com.gymgirl.backend.schedule.repository;

import com.gymgirl.backend.schedule.entity.ClassSession;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClassSessionRepository extends JpaRepository<ClassSession, UUID> {

    List<ClassSession> findAllByScheduleWeekIdOrderByStartsAtAscPlanCodeAsc(
            UUID scheduleWeekId
    );

    List<ClassSession>
            findAllByScheduleWeekIdAndStartsAtAndPlanCodeAndCapacityOrderByCreatedAtAsc(
                    UUID scheduleWeekId,
                    Instant startsAt,
                    String planCode,
                    int capacity
            );

    long countByScheduleWeekIdAndStartsAtAndPlanCodeAndCapacity(
            UUID scheduleWeekId,
            Instant startsAt,
            String planCode,
            int capacity
    );

    boolean existsByCoachIdAndIdNotAndStartsAtLessThanAndEndsAtGreaterThan(
            UUID coachId,
            UUID id,
            Instant endsAt,
            Instant startsAt
    );
}
