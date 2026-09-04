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

    @Column(name = "opening_start", nullable = false)
    LocalTime openingStart;

    @Column(name = "opening_end", nullable = false)
    LocalTime openingEnd;

    @Column(name = "publish_anytime", nullable = false)
    boolean publishAnytime;

    @Column(name = "package_transfer_fee_vnd", nullable = false)
    long packageTransferFeeVnd;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public BranchOperationSettings(UUID branchId) {
        this.branchId = branchId;
        this.publishDayOffset = -1;
        this.publishStartTime = LocalTime.of(18, 0);
        this.publishEndTime = LocalTime.of(22, 0);
        this.openingStart = LocalTime.of(5, 0);
        this.openingEnd = LocalTime.of(22, 0);
        this.publishAnytime = false;
        this.packageTransferFeeVnd = 0;
        this.updatedAt = Instant.now();
    }

    public void applyDefaultOpeningHours(LocalTime startTime, LocalTime endTime) {
        if (openingStart == null
                || openingEnd == null
                || !openingStart.isBefore(openingEnd)) {
            openingStart = startTime;
            openingEnd = endTime;
        }
    }

    public LocalTime effectiveOpeningStart(LocalTime defaultStartTime, LocalTime defaultEndTime) {
        return hasValidOpeningHours() ? openingStart : defaultStartTime;
    }

    public LocalTime effectiveOpeningEnd(LocalTime defaultStartTime, LocalTime defaultEndTime) {
        return hasValidOpeningHours() ? openingEnd : defaultEndTime;
    }

    private boolean hasValidOpeningHours() {
        return openingStart != null
                && openingEnd != null
                && openingStart.isBefore(openingEnd);
    }

    public void updateOpeningHours(LocalTime startTime, LocalTime endTime, Instant now) {
        this.openingStart = startTime;
        this.openingEnd = endTime;
        this.updatedAt = now;
    }

    public void updatePublishWindow(boolean anytime, Integer dayOffset, LocalTime startTime, LocalTime endTime, Instant now) {
        this.publishAnytime = anytime;
        this.publishDayOffset = anytime ? null : dayOffset;
        this.publishStartTime = anytime ? null : startTime;
        this.publishEndTime = anytime ? null : endTime;
        this.updatedAt = now;
    }

    public void updatePackageTransferFee(long feeVnd, Instant now) {
        this.packageTransferFeeVnd = Math.max(0, feeVnd);
        this.updatedAt = now;
    }
}
