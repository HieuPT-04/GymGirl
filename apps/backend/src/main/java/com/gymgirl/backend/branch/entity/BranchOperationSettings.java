package com.gymgirl.backend.branch.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "branch_operation_settings")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class BranchOperationSettings {

    @Id
    @Column(name = "branch_id")
    UUID branchId;

    @Column(name = "publish_day_offset", nullable = false)
    int publishDayOffset;

    @Column(name = "publish_start_time", nullable = false)
    LocalTime publishStartTime;

    @Column(name = "publish_end_time", nullable = false)
    LocalTime publishEndTime;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public BranchOperationSettings(UUID branchId) {
        this.branchId = branchId;
        this.publishDayOffset = -1;
        this.publishStartTime = LocalTime.of(18, 0);
        this.publishEndTime = LocalTime.of(22, 0);
        this.updatedAt = Instant.now();
    }

    public void updatePublishWindow(int dayOffset, LocalTime startTime, LocalTime endTime, Instant now) {
        this.publishDayOffset = dayOffset;
        this.publishStartTime = startTime;
        this.publishEndTime = endTime;
        this.updatedAt = now;
    }
}
