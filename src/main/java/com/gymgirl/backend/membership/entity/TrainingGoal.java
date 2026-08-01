package com.gymgirl.backend.membership.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "training_goals")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TrainingGoal {

    @Id
    UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_package_id", nullable = false, unique = true)
    CustomerPackage customerPackage;

    @Column(name = "target_weight_kg", precision = 6, scale = 2)
    BigDecimal targetWeightKg;

    @Column(name = "target_body_fat_percentage", precision = 5, scale = 2)
    BigDecimal targetBodyFatPercentage;

    @Column(name = "target_waist_cm", precision = 6, scale = 2)
    BigDecimal targetWaistCm;

    @Column(length = 1000)
    String note;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    TrainingGoal(
            UUID id,
            CustomerPackage customerPackage,
            CustomerPackage.GoalValues values,
            Instant now
    ) {
        this.id = id;
        this.customerPackage = customerPackage;
        this.targetWeightKg = values.targetWeightKg();
        this.targetBodyFatPercentage = values.targetBodyFatPercentage();
        this.targetWaistCm = values.targetWaistCm();
        this.note = values.note();
        this.createdAt = now;
        this.updatedAt = now;
    }
}
