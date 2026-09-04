package com.gymgirl.backend.membership.entity;

import com.gymgirl.backend.catalog.entity.PackagePlan;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.model.MeasurementType;
import com.gymgirl.backend.membership.model.PaymentMethod;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "customer_packages")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CustomerPackage {

    @Id
    UUID id;

    @Column(name = "customer_id", nullable = false)
    UUID customerId;

    @Column(name = "branch_id", nullable = false)
    UUID branchId;

    @Column(name = "package_plan_id", nullable = false)
    UUID packagePlanId;

    @Column(name = "plan_code", nullable = false, length = 50)
    String planCode;

    @Column(name = "plan_name", nullable = false, length = 150)
    String planName;

    @Column(name = "price_vnd", nullable = false)
    long priceVnd;

    @Column(nullable = false)
    int capacity;

    @Column(name = "total_sessions", nullable = false)
    int totalSessions;

    @Column(name = "completed_sessions", nullable = false)
    int completedSessions;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    CustomerPackageStatus status;

    @Column(name = "idempotency_key", nullable = false, unique = true, length = 100)
    String idempotencyKey;

    @Column(name = "request_fingerprint", nullable = false, length = 64)
    String requestFingerprint;

    @Column(name = "activated_at", nullable = false)
    Instant activatedAt;

    @Version
    long version;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    @OneToOne(
            mappedBy = "customerPackage",
            cascade = CascadeType.ALL,
            fetch = FetchType.LAZY,
            optional = false
    )
    Payment payment;

    @OneToMany(
            mappedBy = "customerPackage",
            cascade = CascadeType.ALL,
            orphanRemoval = true
    )
    List<PackageMeasurement> measurements = new ArrayList<>();

    @OneToOne(
            mappedBy = "customerPackage",
            cascade = CascadeType.ALL,
            fetch = FetchType.LAZY,
            optional = false
    )
    TrainingGoal goal;

    public CustomerPackage(
            UUID id,
            UUID customerId,
            UUID branchId,
            PackagePlan plan,
            String idempotencyKey,
            String requestFingerprint,
            UUID actorId,
            PaymentMethod paymentMethod,
            String paymentReference,
            MeasurementValues measurement,
            GoalValues goalValues,
            Instant now
    ) {
        this.id = id;
        this.customerId = customerId;
        this.branchId = branchId;
        this.packagePlanId = plan.getId();
        this.planCode = plan.getCode();
        this.planName = plan.getName();
        this.priceVnd = plan.getPriceVnd();
        this.capacity = plan.getCapacity();
        this.totalSessions = plan.getTotalSessions();
        this.completedSessions = 0;
        this.status = CustomerPackageStatus.ACTIVE;
        this.idempotencyKey = idempotencyKey;
        this.requestFingerprint = requestFingerprint;
        this.activatedAt = now;
        this.createdAt = now;
        this.updatedAt = now;
        this.payment = new Payment(
                UUID.randomUUID(),
                this,
                customerId,
                branchId,
                plan.getPriceVnd(),
                paymentMethod,
                paymentReference,
                actorId,
                now
        );
        this.measurements.add(new PackageMeasurement(
                UUID.randomUUID(),
                this,
                MeasurementType.INITIAL,
                measurement,
                actorId,
                now
        ));
        this.goal = new TrainingGoal(
                UUID.randomUUID(),
                this,
                goalValues,
                now
        );
    }

    public PackageMeasurement getInitialMeasurement() {
        return measurement(MeasurementType.INITIAL);
    }

    public Optional<PackageMeasurement> findFinalMeasurement() {
        return measurements.stream()
                .filter(item -> item.getMeasurementType() == MeasurementType.FINAL)
                .findFirst();
    }

    public void recordFinalMeasurement(
            MeasurementValues values,
            UUID actorId,
            Instant now
    ) {
        if (status != CustomerPackageStatus.AWAITING_ASSESSMENT) {
            throw new IllegalStateException(
                    "Package is not awaiting assessment"
            );
        }
        measurements.stream()
                .filter(item ->
                        item.getMeasurementType() == MeasurementType.FINAL)
                .findFirst()
                .ifPresentOrElse(
                        item -> item.update(values, actorId, now),
                        () -> measurements.add(new PackageMeasurement(
                                UUID.randomUUID(),
                                this,
                                MeasurementType.FINAL,
                                values,
                                actorId,
                                now
                        ))
                );
        updatedAt = now;
    }

    public void approveAssessment(Instant now) {
        if (status != CustomerPackageStatus.AWAITING_ASSESSMENT
                || completedSessions != totalSessions) {
            throw new IllegalStateException(
                    "Package assessment cannot be approved"
            );
        }
        status = CustomerPackageStatus.COMPLETED;
        updatedAt = now;
    }

    public int getRemainingSessions() {
        return totalSessions - completedSessions;
    }

    public void completeSession(Instant now) {
        if (status != CustomerPackageStatus.ACTIVE
                || completedSessions >= totalSessions) {
            throw new IllegalStateException("Package cannot consume another session");
        }
        completedSessions++;
        if (completedSessions == totalSessions) {
            status = CustomerPackageStatus.AWAITING_ASSESSMENT;
        }
        updatedAt = now;
    }

    public void rollbackCompletedSession(Instant now) {
        if (completedSessions <= 0
                || (status != CustomerPackageStatus.ACTIVE
                && status != CustomerPackageStatus.AWAITING_ASSESSMENT)) {
            throw new IllegalStateException("Package has no session to roll back");
        }
        completedSessions--;
        if (status == CustomerPackageStatus.AWAITING_ASSESSMENT) {
            status = CustomerPackageStatus.ACTIVE;
        }
        updatedAt = now;
    }

    public void pause(Instant now) {
        if (status != CustomerPackageStatus.ACTIVE) {
            throw new IllegalStateException("Only active package can be paused");
        }
        status = CustomerPackageStatus.PAUSED;
        updatedAt = now;
    }

    public void resume(Instant now) {
        if (status != CustomerPackageStatus.PAUSED) {
            throw new IllegalStateException("Only paused package can be resumed");
        }
        status = CustomerPackageStatus.ACTIVE;
        updatedAt = now;
    }

    public void transferTo(UUID nextCustomerId, Instant now) {
        if (status != CustomerPackageStatus.ACTIVE
                && status != CustomerPackageStatus.PAUSED) {
            throw new IllegalStateException("Package cannot be transferred");
        }
        if (completedSessions >= totalSessions) {
            throw new IllegalStateException("Package has no remaining sessions");
        }
        customerId = nextCustomerId;
        status = CustomerPackageStatus.ACTIVE;
        updatedAt = now;
    }

    public void addTransferredSessions(int sessions, Instant now) {
        if (status != CustomerPackageStatus.ACTIVE
                && status != CustomerPackageStatus.PAUSED) {
            throw new IllegalStateException("Package cannot receive sessions");
        }
        if (sessions <= 0) {
            throw new IllegalStateException("Transferred sessions must be positive");
        }
        totalSessions += sessions;
        status = CustomerPackageStatus.ACTIVE;
        updatedAt = now;
    }

    public void markTransferredOut(Instant now) {
        if (status != CustomerPackageStatus.ACTIVE
                && status != CustomerPackageStatus.PAUSED) {
            throw new IllegalStateException("Package cannot be transferred out");
        }
        status = CustomerPackageStatus.CANCELLED;
        updatedAt = now;
    }

    private PackageMeasurement measurement(MeasurementType type) {
        return measurements.stream()
                .filter(item -> item.getMeasurementType() == type)
                .findFirst()
                .orElseThrow();
    }

    public record MeasurementValues(
            BigDecimal heightCm,
            BigDecimal weightKg,
            BigDecimal bodyFatPercentage,
            BigDecimal muscleMassKg,
            BigDecimal visceralFatLevel,
            BigDecimal bustCm,
            BigDecimal waistCm,
            BigDecimal abdomenCm,
            BigDecimal hipCm,
            BigDecimal thighCm,
            BigDecimal armCm
    ) {
    }

    public record GoalValues(
            BigDecimal targetWeightKg,
            BigDecimal targetBodyFatPercentage,
            BigDecimal targetWaistCm,
            String note
    ) {
    }
}
