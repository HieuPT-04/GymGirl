package com.gymgirl.backend.schedule.entity;

import com.gymgirl.backend.schedule.model.ClassSessionStatus;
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
@Table(name = "class_sessions")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ClassSession {

    @Id
    UUID id;

    @Column(name = "schedule_week_id", nullable = false)
    UUID scheduleWeekId;

    @Column(name = "branch_id", nullable = false)
    UUID branchId;

    @Column(name = "coach_id")
    UUID coachId;

    @Column(name = "plan_code", nullable = false, length = 50)
    String planCode;

    @Column(nullable = false)
    int capacity;

    @Column(name = "starts_at", nullable = false)
    Instant startsAt;

    @Column(name = "ends_at", nullable = false)
    Instant endsAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    ClassSessionStatus status;

    @Version
    long version;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public ClassSession(
            UUID id,
            ScheduleWeek scheduleWeek,
            String planCode,
            int capacity,
            Instant startsAt,
            Instant now
    ) {
        this.id = id;
        this.scheduleWeekId = scheduleWeek.getId();
        this.branchId = scheduleWeek.getBranchId();
        this.planCode = planCode;
        this.capacity = capacity;
        this.startsAt = startsAt;
        this.endsAt = startsAt.plusSeconds(3600);
        this.status = ClassSessionStatus.DRAFT;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public void assignCoach(UUID coachId, Instant now) {
        this.coachId = coachId;
        this.updatedAt = now;
    }

    public void unassignCoach(Instant now) {
        this.coachId = null;
        this.updatedAt = now;
    }

    public void publish(Instant now) {
        this.status = ClassSessionStatus.PUBLISHED;
        this.updatedAt = now;
    }

    public void close(Instant now) {
        this.status = ClassSessionStatus.CLOSED;
        this.updatedAt = now;
    }

    public void reopen(Instant now) {
        this.status = ClassSessionStatus.PUBLISHED;
        this.updatedAt = now;
    }
}
