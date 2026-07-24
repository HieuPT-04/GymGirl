package com.gymgirl.backend.membership.dto.request;

import com.gymgirl.backend.membership.model.PaymentMethod;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record CreateCustomerPackageRequest(
        @NotNull UUID packagePlanId,
        @Positive long amountVnd,
        @NotNull PaymentMethod paymentMethod,
        @Size(max = 100) String paymentReference,
        @NotNull @Valid InitialMeasurementRequest initialMeasurement,
        @NotNull @Valid TrainingGoalRequest goal
) {
}
