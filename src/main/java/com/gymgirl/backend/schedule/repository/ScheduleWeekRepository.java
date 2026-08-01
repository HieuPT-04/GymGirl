package com.gymgirl.backend.schedule.repository;

import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ScheduleWeekRepository extends JpaRepository<ScheduleWeek, UUID> {

    Optional<ScheduleWeek> findByBranchIdAndWeekStart(UUID branchId, LocalDate weekStart);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select week from ScheduleWeek week where week.id = :id")
    Optional<ScheduleWeek> findByIdForUpdate(@Param("id") UUID id);

    List<ScheduleWeek> findAllByOrderByWeekStartAsc();

    @Query(value = """
            SELECT id
            FROM gym_branches
            WHERE status = 'ACTIVE'
            """, nativeQuery = true)
    List<UUID> findActiveBranchIds();

    @Modifying
    @Query(value = """
            INSERT INTO schedule_weeks (
                id,
                branch_id,
                week_start,
                status,
                created_at,
                updated_at
            )
            VALUES (
                :id,
                :branchId,
                :weekStart,
                CAST(:status AS VARCHAR),
                :now,
                :now
            )
            ON CONFLICT (branch_id, week_start) DO NOTHING
            """, nativeQuery = true)
    void insertIfAbsent(
            @Param("id") UUID id,
            @Param("branchId") UUID branchId,
            @Param("weekStart") LocalDate weekStart,
            @Param("status") String status,
            @Param("now") Instant now
    );
}
