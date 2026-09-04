package com.gymgirl.backend.membership.dto.request;

import com.gymgirl.backend.membership.model.PaymentMethod;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record TransferCustomerPackageRequest(
        UUID targetCustomerId,
        @Size(max = 20) String targetPhone,
        @Size(max = 150) String targetFullName,
        @Min(0) long feeVnd,
        @NotNull PaymentMethod paymentMethod,
        @Size(max = 100) String paymentReference,
        @NotBlank @Size(max = 500) String note
) {
}
