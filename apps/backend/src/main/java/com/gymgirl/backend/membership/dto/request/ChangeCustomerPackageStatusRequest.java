package com.gymgirl.backend.membership.dto.request;

import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ChangeCustomerPackageStatusRequest(
        @NotNull CustomerPackageStatus status,
        @NotBlank @Size(max = 500) String reason
) {
}
