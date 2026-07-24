package com.gymgirl.backend.membership.entity;

import com.gymgirl.backend.membership.model.MeasurementType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "package_measurements")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PackageMeasurement {

    @Id
    UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_package_id", nullable = false)
    CustomerPackage customerPackage;

    @Enumerated(EnumType.STRING)
    @Column(name = "measurement_type", nullable = false, length = 20)
    MeasurementType measurementType;

    @Column(name = "height_cm", nullable = false, precision = 6, scale = 2)
    BigDecimal heightCm;

    @Column(name = "weight_kg", nullable = false, precision = 6, scale = 2)
    BigDecimal weightKg;

    @Column(name = "body_fat_percentage", precision = 5, scale = 2)
    BigDecimal bodyFatPercentage;

    @Column(name = "muscle_mass_kg", precision = 6, scale = 2)
    BigDecimal muscleMassKg;

    @Column(name = "visceral_fat_level", precision = 5, scale = 2)
    BigDecimal visceralFatLevel;

    @Column(name = "bust_cm", precision = 6, scale = 2)
    BigDecimal bustCm;

    @Column(name = "waist_cm", precision = 6, scale = 2)
    BigDecimal waistCm;

    @Column(name = "abdomen_cm", precision = 6, scale = 2)
    BigDecimal abdomenCm;

    @Column(name = "hip_cm", precision = 6, scale = 2)
    BigDecimal hipCm;

    @Column(name = "thigh_cm", precision = 6, scale = 2)
    BigDecimal thighCm;

    @Column(name = "arm_cm", precision = 6, scale = 2)
    BigDecimal armCm;

    @Column(name = "measured_by", nullable = false)
    UUID measuredBy;

    @Column(name = "measured_at", nullable = false)
    Instant measuredAt;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    PackageMeasurement(
            UUID id,
            CustomerPackage customerPackage,
            MeasurementType measurementType,
            CustomerPackage.MeasurementValues values,
            UUID measuredBy,
            Instant now
    ) {
        this.id = id;
        this.customerPackage = customerPackage;
        this.measurementType = measurementType;
        this.heightCm = values.heightCm();
        this.weightKg = values.weightKg();
        this.bodyFatPercentage = values.bodyFatPercentage();
        this.muscleMassKg = values.muscleMassKg();
        this.visceralFatLevel = values.visceralFatLevel();
        this.bustCm = values.bustCm();
        this.waistCm = values.waistCm();
        this.abdomenCm = values.abdomenCm();
        this.hipCm = values.hipCm();
        this.thighCm = values.thighCm();
        this.armCm = values.armCm();
        this.measuredBy = measuredBy;
        this.measuredAt = now;
        this.createdAt = now;
    }

    void update(
            CustomerPackage.MeasurementValues values,
            UUID measuredBy,
            Instant now
    ) {
        this.heightCm = values.heightCm();
        this.weightKg = values.weightKg();
        this.bodyFatPercentage = values.bodyFatPercentage();
        this.muscleMassKg = values.muscleMassKg();
        this.visceralFatLevel = values.visceralFatLevel();
        this.bustCm = values.bustCm();
        this.waistCm = values.waistCm();
        this.abdomenCm = values.abdomenCm();
        this.hipCm = values.hipCm();
        this.thighCm = values.thighCm();
        this.armCm = values.armCm();
        this.measuredBy = measuredBy;
        this.measuredAt = now;
    }
}
