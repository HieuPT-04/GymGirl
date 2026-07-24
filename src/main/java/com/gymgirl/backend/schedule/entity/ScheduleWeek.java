package com.gymgirl.backend.schedule.entity;

import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "schedule_weeks")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ScheduleWeek {

    @Id
    UUID id;

    @Column(name = "branch_id", nullable = false)
    UUID branchId;

    @Column(name = "week_start", nullable = false)
    LocalDate weekStart;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    ScheduleWeekStatus status;

    @Column(name = "published_at")
    Instant publishedAt;

    @Version
    long version;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public void synchronize(ScheduleWeekStatus newStatus, Instant now) {
        if (status != newStatus) {
            status = newStatus;
            updatedAt = now;
        }
    }

    public void publish(Instant now) {
        status = ScheduleWeekStatus.PUBLISHED;
        publishedAt = now;
        updatedAt = now;
    }
}
