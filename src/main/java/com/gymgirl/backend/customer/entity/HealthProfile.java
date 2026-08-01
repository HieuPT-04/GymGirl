package com.gymgirl.backend.customer.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
@Table(name = "health_profiles")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class HealthProfile {

    @Id
    UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false, unique = true)
    Customer customer;

    @Column(name = "medical_conditions", length = 1000)
    String medicalConditions;

    @Column(name = "injury_history", length = 1000)
    String injuryHistory;

    @Column(name = "health_note", length = 2000)
    String healthNote;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    HealthProfile(
            UUID id,
            Customer customer,
            String medicalConditions,
            String injuryHistory,
            String healthNote,
            Instant now
    ) {
        this.id = id;
        this.customer = customer;
        this.medicalConditions = medicalConditions;
        this.injuryHistory = injuryHistory;
        this.healthNote = healthNote;
        this.createdAt = now;
        this.updatedAt = now;
    }

    void update(
            String medicalConditions,
            String injuryHistory,
            String healthNote,
            Instant now
    ) {
        if (medicalConditions != null) {
            this.medicalConditions = medicalConditions;
        }
        if (injuryHistory != null) {
            this.injuryHistory = injuryHistory;
        }
        if (healthNote != null) {
            this.healthNote = healthNote;
        }
        updatedAt = now;
    }
}
