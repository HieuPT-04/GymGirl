package com.gymgirl.backend.membership.dto.response;

import com.gymgirl.backend.membership.model.PaymentMethod;
import com.gymgirl.backend.membership.model.PaymentStatus;
import java.time.Instant;
import java.util.UUID;

public record PaymentResponse(
        UUID id,
        long amountVnd,
        PaymentMethod paymentMethod,
        PaymentStatus status,
        String paymentReference,
        Instant paidAt
) {
}
