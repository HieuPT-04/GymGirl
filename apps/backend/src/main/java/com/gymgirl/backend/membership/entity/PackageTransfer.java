package com.gymgirl.backend.membership.entity;

import com.gymgirl.backend.membership.model.PaymentMethod;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "package_transfers")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PackageTransfer {

    @Id
    UUID id;

    @Column(name = "customer_package_id", nullable = false)
    UUID customerPackageId;

    @Column(name = "from_customer_id", nullable = false)
    UUID fromCustomerId;

    @Column(name = "to_customer_id", nullable = false)
    UUID toCustomerId;

    @Column(name = "branch_id", nullable = false)
    UUID branchId;

    @Column(name = "fee_vnd", nullable = false)
    long feeVnd;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 30)
    PaymentMethod paymentMethod;

    @Column(name = "payment_reference", length = 100)
    String paymentReference;

    @Column(length = 500)
    String note;

    @Column(name = "transferred_by", nullable = false)
    UUID transferredBy;

    @Column(name = "transferred_at", nullable = false)
    Instant transferredAt;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public PackageTransfer(
            UUID id,
            UUID customerPackageId,
            UUID fromCustomerId,
            UUID toCustomerId,
            UUID branchId,
            long feeVnd,
            PaymentMethod paymentMethod,
            String paymentReference,
            String note,
            UUID transferredBy,
            Instant now
    ) {
        this.id = id;
        this.customerPackageId = customerPackageId;
        this.fromCustomerId = fromCustomerId;
        this.toCustomerId = toCustomerId;
        this.branchId = branchId;
        this.feeVnd = feeVnd;
        this.paymentMethod = paymentMethod;
        this.paymentReference = paymentReference;
        this.note = note;
        this.transferredBy = transferredBy;
        this.transferredAt = now;
        this.createdAt = now;
    }
}
