package com.gymgirl.backend.membership;

import com.gymgirl.backend.catalog.entity.PackagePlan;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.model.PaymentMethod;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class CustomerPackageEntityTest {

    @Test
    void snapshotsPlanAndBuildsCompleteActiveAggregate() {
        PackagePlan plan = mock(PackagePlan.class);
        UUID planId = UUID.randomUUID();
        when(plan.getId()).thenReturn(planId);
        when(plan.getCode()).thenReturn("GROUP_1_TO_5");
        when(plan.getName()).thenReturn("Gói nhóm");
        when(plan.getPriceVnd()).thenReturn(2_600_000L);
        when(plan.getCapacity()).thenReturn(5);
        when(plan.getTotalSessions()).thenReturn(12);

        CustomerPackage customerPackage = new CustomerPackage(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                plan,
                "entity-test-key",
                "fingerprint",
                UUID.randomUUID(),
                PaymentMethod.CASH,
                null,
                new CustomerPackage.MeasurementValues(
                        new BigDecimal("160.00"),
                        new BigDecimal("64.00"),
                        null,
                        null,
                        null,
                        null,
                        new BigDecimal("72.00"),
                        null,
                        null,
                        null,
                        null
                ),
                new CustomerPackage.GoalValues(
                        new BigDecimal("58.00"),
                        null,
                        new BigDecimal("66.00"),
                        "Giảm mỡ"
                ),
                Instant.parse("2026-07-24T07:00:00Z")
        );

        assertThat(customerPackage.getPackagePlanId()).isEqualTo(planId);
        assertThat(customerPackage.getPriceVnd()).isEqualTo(2_600_000L);
        assertThat(customerPackage.getTotalSessions()).isEqualTo(12);
        assertThat(customerPackage.getRemainingSessions()).isEqualTo(12);
        assertThat(customerPackage.getStatus()).isEqualTo(CustomerPackageStatus.ACTIVE);
        assertThat(customerPackage.getPayment().getAmountVnd()).isEqualTo(2_600_000L);
        assertThat(customerPackage.getInitialMeasurement().getHeightCm())
                .isEqualByComparingTo("160.00");
        assertThat(customerPackage.getGoal().getTargetWeightKg())
                .isEqualByComparingTo("58.00");
    }

    @Test
    void pausesAndResumesOnlyFromExpectedState() {
        PackagePlan plan = mock(PackagePlan.class);
        when(plan.getId()).thenReturn(UUID.randomUUID());
        when(plan.getCode()).thenReturn("GROUP_1_TO_5");
        when(plan.getName()).thenReturn("Gói nhóm");
        when(plan.getPriceVnd()).thenReturn(2_600_000L);
        when(plan.getCapacity()).thenReturn(5);
        when(plan.getTotalSessions()).thenReturn(12);
        CustomerPackage customerPackage = new CustomerPackage(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                plan,
                "pause-test-key",
                "fingerprint",
                UUID.randomUUID(),
                PaymentMethod.CASH,
                null,
                new CustomerPackage.MeasurementValues(
                        new BigDecimal("160"),
                        new BigDecimal("60"),
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        null
                ),
                new CustomerPackage.GoalValues(null, null, null, "Khỏe hơn"),
                Instant.parse("2026-07-24T07:00:00Z")
        );

        customerPackage.pause(Instant.parse("2026-07-25T07:00:00Z"));
        assertThat(customerPackage.getStatus())
                .isEqualTo(CustomerPackageStatus.PAUSED);

        customerPackage.resume(Instant.parse("2026-07-26T07:00:00Z"));
        assertThat(customerPackage.getStatus())
                .isEqualTo(CustomerPackageStatus.ACTIVE);
    }
}
