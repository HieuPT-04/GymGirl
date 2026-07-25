package com.gymgirl.backend.coach.repository;

import com.gymgirl.backend.coach.entity.Coach;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CoachRepository extends JpaRepository<Coach, UUID> {

    @Override
    @EntityGraph(attributePaths = "userAccount")
    Optional<Coach> findById(UUID id);

    @EntityGraph(attributePaths = "userAccount")
    Optional<Coach> findByUserAccountId(UUID userAccountId);

    @EntityGraph(attributePaths = "userAccount")
    List<Coach> findAllByBranchIdOrderByFullNameAsc(UUID branchId);

    @Query(value = """
            SELECT COUNT(*)
            FROM coaches coach
            WHERE coach.branch_id = :branchId
              AND coach.status = 'ACTIVE'
              AND (
                  coach.employment_type = 'FULL_TIME'
                  OR EXISTS (
                      SELECT 1
                      FROM coach_availabilities availability
                      WHERE availability.coach_id = coach.id
                        AND availability.starts_at <= :startsAt
                        AND availability.ends_at >= :endsAt
                  )
              )
              AND NOT EXISTS (
                  SELECT 1
                  FROM coach_leaves coach_leave
                  WHERE coach_leave.coach_id = coach.id
                    AND coach_leave.starts_at < :endsAt
                    AND coach_leave.ends_at > :startsAt
              )
            """, nativeQuery = true)
    int countAvailableForSlot(
            @Param("branchId") UUID branchId,
            @Param("startsAt") Instant startsAt,
            @Param("endsAt") Instant endsAt
    );

    @Query(value = """
            SELECT EXISTS (
                SELECT 1
                FROM coaches coach
                WHERE coach.id = :coachId
                  AND coach.branch_id = :branchId
                  AND coach.status = 'ACTIVE'
                  AND (
                      coach.employment_type = 'FULL_TIME'
                      OR EXISTS (
                          SELECT 1
                          FROM coach_availabilities availability
                          WHERE availability.coach_id = coach.id
                            AND availability.starts_at <= :startsAt
                            AND availability.ends_at >= :endsAt
                      )
                  )
                  AND NOT EXISTS (
                      SELECT 1
                      FROM coach_leaves coach_leave
                      WHERE coach_leave.coach_id = coach.id
                        AND coach_leave.starts_at < :endsAt
                        AND coach_leave.ends_at > :startsAt
                  )
            )
            """, nativeQuery = true)
    boolean isAvailableForSlot(
            @Param("coachId") UUID coachId,
            @Param("branchId") UUID branchId,
            @Param("startsAt") Instant startsAt,
            @Param("endsAt") Instant endsAt
    );

    @Query(value = """
            SELECT COALESCE((
                SELECT session.coach_id = :coachId
                FROM session_ledgers ledger
                JOIN class_sessions session
                    ON session.id = ledger.class_session_id
                WHERE ledger.customer_package_id = :customerPackageId
                  AND ledger.status = 'APPLIED'
                ORDER BY ledger.applied_at DESC
                LIMIT 1
            ), FALSE)
            """, nativeQuery = true)
    boolean isLastSessionCoach(
            @Param("coachId") UUID coachId,
            @Param("customerPackageId") UUID customerPackageId
    );
}
