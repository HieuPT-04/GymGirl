package com.gymgirl.backend.branch.entity;

import com.gymgirl.backend.branch.model.BranchStatus;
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
@Table(name = "gym_branches")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class GymBranch {

    @Id
    UUID id;

    @Column(nullable = false, unique = true, length = 50)
    String code;

    @Column(nullable = false, length = 150)
    String name;

    @Column(length = 255)
    String address;

    @Column(length = 20)
    String phone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    BranchStatus status;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;

    public GymBranch(
            UUID id,
            String code,
            String name,
            String address,
            String phone,
            Instant createdAt
    ) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.address = address;
        this.phone = phone;
        this.status = BranchStatus.ACTIVE;
        this.createdAt = createdAt;
        this.updatedAt = createdAt;
    }
}
