package com.gymgirl.backend.coach.entity;

import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.coach.model.CoachStatus;
import com.gymgirl.backend.coach.model.EmploymentType;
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
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "coaches")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Coach {

    @Id
    UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_account_id", nullable = false, unique = true)
    UserAccount userAccount;

    @Column(name = "branch_id", nullable = false)
    UUID branchId;

    @Column(name = "full_name", nullable = false, length = 150)
    String fullName;

    @Enumerated(EnumType.STRING)
    @Column(name = "employment_type", nullable = false, length = 20)
    EmploymentType employmentType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    CoachStatus status;

    @Version
    long version;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public Coach(
            UUID id,
            UserAccount userAccount,
            UUID branchId,
            String fullName,
            EmploymentType employmentType,
            Instant now
    ) {
        this.id = id;
        this.userAccount = userAccount;
        this.branchId = branchId;
        this.fullName = fullName;
        this.employmentType = employmentType;
        this.status = CoachStatus.ACTIVE;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public void update(
            String fullName,
            EmploymentType employmentType,
            CoachStatus status,
            Instant now
    ) {
        if (fullName != null) {
            this.fullName = fullName;
        }
        if (employmentType != null) {
            this.employmentType = employmentType;
        }
        if (status != null) {
            this.status = status;
            userAccount.changeActiveStatus(status == CoachStatus.ACTIVE);
        }
        this.updatedAt = now;
    }
}
