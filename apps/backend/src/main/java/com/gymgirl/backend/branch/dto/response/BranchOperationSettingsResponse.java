package com.gymgirl.backend.branch.dto.response;

import java.time.LocalTime;
import java.util.UUID;

public record BranchOperationSettingsResponse(
        UUID branchId,
        String gymName,
        String phone,
        String address,
        LocalTime openingStart,
        LocalTime openingEnd,
        int bookingLockMinutes,
        boolean noShowDeductsSession,
        boolean publishAnytime,
        Integer publishDayOffset,
        LocalTime publishStartTime,
        LocalTime publishEndTime,
        long packageTransferFeeVnd
) {
}
