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

    @Column(name = "publish_day_offset")
    Integer publishDayOffset;

    @Column(name = "publish_start_time")
    LocalTime publishStartTime;

    @Column(name = "publish_end_time")
    LocalTime publishEndTime;

    @Column(name = "publish_anytime", nullable = false)
    boolean publishAnytime;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public BranchOperationSettings(UUID branchId) {
        this.branchId = branchId;
        this.publishDayOffset = -1;
        this.publishStartTime = LocalTime.of(18, 0);
        this.publishEndTime = LocalTime.of(22, 0);
        this.publishAnytime = false;
        this.updatedAt = Instant.now();
    }

    public void updatePublishWindow(boolean anytime, Integer dayOffset, LocalTime startTime, LocalTime endTime, Instant now) {
        this.publishAnytime = anytime;
        this.publishDayOffset = anytime ? null : dayOffset;
        this.publishStartTime = anytime ? null : startTime;
        this.publishEndTime = anytime ? null : endTime;
        this.updatedAt = now;
    }
}
