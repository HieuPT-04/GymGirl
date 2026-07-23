package com.gymgirl.backend.customer.entity;

import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.customer.model.CustomerStatus;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "customers")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Customer {

    @Id
    UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_account_id", nullable = false, unique = true)
    UserAccount userAccount;

    @Column(name = "home_branch_id", nullable = false)
    UUID homeBranchId;

    @Column(name = "full_name", nullable = false, length = 150)
    String fullName;

    @Column(name = "date_of_birth")
    LocalDate dateOfBirth;

    @Column(length = 255)
    String address;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    CustomerStatus status;

    @Version
    long version;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    @OneToOne(
            mappedBy = "customer",
            cascade = CascadeType.ALL,
            orphanRemoval = true,
            optional = false
    )
    HealthProfile healthProfile;

    public Customer(
            UUID id,
            UserAccount userAccount,
            UUID homeBranchId,
            String fullName,
            LocalDate dateOfBirth,
            String address,
            String medicalConditions,
            String injuryHistory,
            String healthNote,
            Instant now
    ) {
        this.id = id;
        this.userAccount = userAccount;
        this.homeBranchId = homeBranchId;
        this.fullName = fullName;
        this.dateOfBirth = dateOfBirth;
        this.address = address;
        this.status = CustomerStatus.ACTIVE;
        this.createdAt = now;
        this.updatedAt = now;
        this.healthProfile = new HealthProfile(
                UUID.randomUUID(),
                this,
                medicalConditions,
                injuryHistory,
                healthNote,
                now
        );
    }

    public void updateProfile(
            String fullName,
            LocalDate dateOfBirth,
            String address,
            String medicalConditions,
            String injuryHistory,
            String healthNote,
            Instant now
    ) {
        if (fullName != null) {
            this.fullName = fullName;
        }
        if (dateOfBirth != null) {
            this.dateOfBirth = dateOfBirth;
        }
        if (address != null) {
            this.address = address;
        }
        healthProfile.update(medicalConditions, injuryHistory, healthNote, now);
        updatedAt = now;
    }

    public void changeStatus(CustomerStatus status, Instant now) {
        this.status = status;
        userAccount.changeActiveStatus(status == CustomerStatus.ACTIVE);
        updatedAt = now;
    }
}
