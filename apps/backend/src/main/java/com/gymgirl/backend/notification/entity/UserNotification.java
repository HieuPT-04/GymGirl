package com.gymgirl.backend.notification.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "user_notifications")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserNotification {

    @Id
    UUID id;

    @Column(name = "user_account_id", nullable = false)
    UUID userAccountId;

    @Column(name = "branch_id")
    UUID branchId;

    @Column(nullable = false, length = 50)
    String type;

    @Column(nullable = false, length = 150)
    String title;

    @Column(nullable = false, length = 500)
    String body;

    @Column(name = "target_type", length = 80)
    String targetType;

    @Column(name = "target_id", length = 100)
    String targetId;

    @Column(name = "read_at")
    Instant readAt;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public UserNotification(
            UUID id,
            UUID userAccountId,
            UUID branchId,
            String type,
            String title,
            String body,
            String targetType,
            String targetId,
            Instant createdAt
    ) {
        this.id = id;
        this.userAccountId = userAccountId;
        this.branchId = branchId;
        this.type = type;
        this.title = title;
        this.body = body;
        this.targetType = targetType;
        this.targetId = targetId;
        this.createdAt = createdAt;
    }

    public void markRead(Instant now) {
        if (readAt == null) {
            readAt = now;
        }
    }
}
