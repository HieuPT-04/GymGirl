package com.gymgirl.backend.branch.dto.request;

import jakarta.validation.constraints.Min;

public record UpdatePackageTransferFeeRequest(
        @Min(0) long packageTransferFeeVnd
) {
}
