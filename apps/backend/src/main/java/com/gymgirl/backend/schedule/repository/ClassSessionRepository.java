package com.gymgirl.backend.schedule.repository;

import com.gymgirl.backend.schedule.entity.ClassSession;
import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface ClassSessionRepository extends JpaRepository<ClassSession, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select session from ClassSession session where session.id = :id")
    Optional<ClassSession> findByIdForUpdate(@Param("id") UUID id);

    List<ClassSession> findAllByScheduleWeekIdOrderByStartsAtAscPlanCodeAsc(
            UUID scheduleWeekId
    );

    List<ClassSession> findAllByStatusInAndStartsAtGreaterThanEqualAndStartsAtLessThan(
            Collection<ClassSessionStatus> statuses,
            Instant startsAt,
            Instant endsAt
    );

    List<ClassSession>
            findAllByCoachIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAtAsc(
                    UUID coachId,
                    Instant startsAt,
                    Instant endsAt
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

    boolean existsByCoachIdAndStatusInAndStartsAtLessThanAndEndsAtGreaterThan(
            UUID coachId,
            Collection<ClassSessionStatus> statuses,
            Instant endsAt,
            Instant startsAt
    );

    List<ClassSession> findAllByCoachIdAndStatusInAndStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAsc(
            UUID coachId,
            Collection<ClassSessionStatus> statuses,
            Instant endsAt,
            Instant startsAt
    );

    long countByCoachIdAndStartsAtGreaterThanEqualAndStartsAtLessThan(
            UUID coachId,
            Instant startsAt,
            Instant endsAt
    );

    @Query(value = """
            SELECT
                slot.starts_at AS startsAt,
                slot.ends_at AS endsAt,
                SUM(slot.capacity - slot.assigned_count) AS remainingCapacity
            FROM (
                SELECT
                    session.id,
                    session.starts_at,
                    session.ends_at,
                    session.capacity,
                    COUNT(booking.id) AS assigned_count
                FROM class_sessions session
                LEFT JOIN bookings booking
                  ON booking.class_session_id = session.id
                 AND booking.status IN (
                     'ASSIGNED', 'CHECKED_IN', 'COMPLETED'
                 )
                WHERE session.schedule_week_id = :scheduleWeekId
                  AND session.plan_code = :planCode
                  AND session.capacity = :planCapacity
                  AND session.status IN ('PUBLISHED', 'IN_PROGRESS')
                GROUP BY session.id
            ) slot
            GROUP BY slot.starts_at, slot.ends_at
            ORDER BY slot.starts_at
            """, nativeQuery = true)
    List<CustomerScheduleSlotRow> summarizePublishedSlots(
            @Param("scheduleWeekId") UUID scheduleWeekId,
            @Param("planCode") String planCode,
            @Param("planCapacity") int planCapacity
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<ClassSession>
            findAllByScheduleWeekIdAndStartsAtAndPlanCodeAndCapacityAndStatusInOrderByCreatedAtAsc(
                    UUID scheduleWeekId,
                    Instant startsAt,
                    String planCode,
                    int capacity,
                    Collection<ClassSessionStatus> statuses
            );
}
