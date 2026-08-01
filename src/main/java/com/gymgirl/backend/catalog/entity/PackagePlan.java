package com.gymgirl.backend.catalog.entity;

import com.gymgirl.backend.catalog.model.PackagePlanStatus;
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
@Table(name = "package_plans")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PackagePlan {

    @Id
    UUID id;

    @Column(nullable = false, unique = true, length = 50)
    String code;

    @Column(nullable = false, length = 150)
    String name;

    @Column(name = "price_vnd", nullable = false)
    long priceVnd;

    @Column(nullable = false)
    int capacity;

    @Column(name = "total_sessions", nullable = false)
    int totalSessions;

    @Column(name = "display_order", nullable = false)
    int displayOrder;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    PackagePlanStatus status;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;
}
