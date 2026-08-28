package com.gymgirl.backend.booking.repository;

import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.model.BookingStatus;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    boolean existsByCustomerIdAndStatusInAndStartsAtLessThanAndEndsAtGreaterThan(
            UUID customerId,
            Collection<BookingStatus> statuses,
            Instant endsAt,
            Instant startsAt
    );

    List<Booking> findAllByCustomerIdOrderByStartsAtDesc(UUID customerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<Booking> findAllByStatusAndClassSessionIdIsNullAndEndsAtLessThanEqualOrderByEndsAtAsc(
            BookingStatus status,
            Instant endsAt
    );

    boolean existsByCustomerPackageIdAndStatusIn(
            UUID customerPackageId,
            Collection<BookingStatus> statuses
    );

    List<Booking> findAllByCustomerIdAndScheduleWeekIdOrderByStartsAtAsc(
            UUID customerId,
            UUID scheduleWeekId
    );

    List<Booking> findAllByScheduleWeekIdOrderByStartsAtAscCreatedAtAsc(
            UUID scheduleWeekId
    );

    List<Booking> findAllByScheduleWeekIdAndStartsAtAndPlanCodeAndPlanCapacityAndStatusOrderByCreatedAtAsc(
            UUID scheduleWeekId,
            Instant startsAt,
            String planCode,
            int planCapacity,
            BookingStatus status
    );

    boolean existsByScheduleWeekIdAndStartsAtAndPlanCodeAndPlanCapacityAndStatusAndClassSessionIdIsNull(
            UUID scheduleWeekId,
            Instant startsAt,
            String planCode,
            int planCapacity,
            BookingStatus status
    );

    @Query("""
            select count(booking)
            from Booking booking
            where booking.classSessionId = :classSessionId
              and booking.status in (
                  com.gymgirl.backend.booking.model.BookingStatus.ASSIGNED,
                  com.gymgirl.backend.booking.model.BookingStatus.CHECKED_IN,
                  com.gymgirl.backend.booking.model.BookingStatus.COMPLETED
              )
            """)
    long countOccupyingByClassSessionId(
            @Param("classSessionId") UUID classSessionId
    );

    boolean existsByCustomerIdAndStatusInAndStartsAtGreaterThanEqualAndStartsAtLessThan(
            UUID customerId,
            Collection<BookingStatus> statuses,
            Instant dayStartsAt,
            Instant nextDayStartsAt
    );

    boolean existsByCustomerIdAndIdNotAndStatusInAndStartsAtGreaterThanEqualAndStartsAtLessThan(
            UUID customerId,
            UUID id,
            Collection<BookingStatus> statuses,
            Instant dayStartsAt,
            Instant nextDayStartsAt
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select booking from Booking booking where booking.id = :id")
    java.util.Optional<Booking> findByIdForUpdate(@Param("id") UUID id);

    boolean existsByClassSessionIdAndStatus(
            UUID classSessionId,
            BookingStatus status
    );

    List<Booking> findAllByClassSessionIdOrderByCreatedAtAsc(UUID classSessionId);

    List<Booking> findAllByClassSessionIdAndStatus(
            UUID classSessionId,
            BookingStatus status
    );

    @Query(value = """
            SELECT
                starts_at AS startsAt,
                plan_code AS planCode,
                plan_capacity AS planCapacity,
                COUNT(*) AS bookingCount
            FROM bookings
            WHERE schedule_week_id = :scheduleWeekId
              AND branch_id = :branchId
              AND status IN ('REGISTERED', 'ASSIGNED')
            GROUP BY starts_at, plan_code, plan_capacity
            ORDER BY starts_at, plan_capacity DESC, plan_code
            """, nativeQuery = true)
    List<BookingDemandRow> summarizeDemand(
            @Param("scheduleWeekId") UUID scheduleWeekId,
            @Param("branchId") UUID branchId
    );
}
