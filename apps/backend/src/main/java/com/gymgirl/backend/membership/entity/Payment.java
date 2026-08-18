package com.gymgirl.backend.membership.entity;

import com.gymgirl.backend.membership.model.PaymentMethod;
import com.gymgirl.backend.membership.model.PaymentStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "payments")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Payment {

    @Id
    UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_package_id", nullable = false, unique = true)
    CustomerPackage customerPackage;

    @Column(name = "customer_id", nullable = false)
    UUID customerId;

    @Column(name = "branch_id", nullable = false)
    UUID branchId;

    @Column(name = "amount_vnd", nullable = false)
    long amountVnd;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 30)
    PaymentMethod paymentMethod;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    PaymentStatus status;

    @Column(name = "payment_reference", length = 100)
    String paymentReference;

    @Column(name = "received_by", nullable = false)
    UUID receivedBy;

    @Column(name = "paid_at", nullable = false)
    Instant paidAt;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    Payment(
            UUID id,
            CustomerPackage customerPackage,
            UUID customerId,
            UUID branchId,
            long amountVnd,
            PaymentMethod paymentMethod,
            String paymentReference,
            UUID receivedBy,
            Instant now
    ) {
        this.id = id;
        this.customerPackage = customerPackage;
        this.customerId = customerId;
        this.branchId = branchId;
        this.amountVnd = amountVnd;
        this.paymentMethod = paymentMethod;
        this.status = PaymentStatus.PAID;
        this.paymentReference = paymentReference;
        this.receivedBy = receivedBy;
        this.paidAt = now;
        this.createdAt = now;
    }
}
