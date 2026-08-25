package com.gymgirl.backend.booking.entity;

import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "bookings")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Booking {

    @Id
    UUID id;

    @Column(name = "schedule_week_id", nullable = false)
    UUID scheduleWeekId;

    @Column(name = "customer_id", nullable = false)
    UUID customerId;

    @Column(name = "customer_package_id", nullable = false)
    UUID customerPackageId;

    @Column(name = "branch_id", nullable = false)
    UUID branchId;

    @Column(name = "plan_code", nullable = false, length = 50)
    String planCode;

    @Column(name = "plan_capacity", nullable = false)
    int planCapacity;

    @Column(name = "starts_at", nullable = false)
    Instant startsAt;

    @Column(name = "ends_at", nullable = false)
    Instant endsAt;

    @Column(name = "class_session_id")
    UUID classSessionId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    BookingStatus status;

    @Version
    long version;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public Booking(
            UUID id,
            ScheduleWeek scheduleWeek,
            CustomerPackage customerPackage,
            Instant startsAt,
            Instant now
    ) {
        this.id = id;
        this.scheduleWeekId = scheduleWeek.getId();
        this.customerId = customerPackage.getCustomerId();
        this.customerPackageId = customerPackage.getId();
        this.branchId = customerPackage.getBranchId();
        this.planCode = customerPackage.getPlanCode();
        this.planCapacity = customerPackage.getCapacity();
        this.startsAt = startsAt;
        this.endsAt = startsAt.plusSeconds(3600);
        this.status = BookingStatus.REGISTERED;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public void assignTo(UUID classSessionId, Instant now) {
        this.classSessionId = classSessionId;
        this.status = BookingStatus.ASSIGNED;
        this.updatedAt = now;
    }

    public void cancel(Instant now) {
        this.status = BookingStatus.CANCELLED;
        this.updatedAt = now;
    }

    public void expire(Instant now) {
        if (status != BookingStatus.REGISTERED || classSessionId != null) {
            throw new IllegalStateException(
                    "Only unassigned registered booking can expire"
            );
        }
        this.status = BookingStatus.EXPIRED;
        this.updatedAt = now;
    }

    public void recordAttendance(BookingStatus attendanceStatus, Instant now) {
        if (attendanceStatus != BookingStatus.CHECKED_IN
                && attendanceStatus != BookingStatus.NO_SHOW) {
            throw new IllegalArgumentException("Unsupported attendance status");
        }
        this.status = attendanceStatus;
        this.updatedAt = now;
    }

    public void complete(Instant now) {
        if (status != BookingStatus.CHECKED_IN) {
            throw new IllegalStateException("Only checked-in booking can complete");
        }
        this.status = BookingStatus.COMPLETED;
        this.updatedAt = now;
    }

    public void reopen(Instant now) {
        if (status != BookingStatus.COMPLETED) {
            throw new IllegalStateException("Only completed booking can reopen");
        }
        this.status = BookingStatus.CHECKED_IN;
        this.updatedAt = now;
    }
}
