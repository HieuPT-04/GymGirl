package com.gymgirl.backend.notification.repository;

import com.gymgirl.backend.notification.entity.UserNotification;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserNotificationRepository
        extends JpaRepository<UserNotification, UUID> {

    List<UserNotification> findTop50ByUserAccountIdOrderByCreatedAtDesc(
            UUID userAccountId
    );

    Optional<UserNotification> findByIdAndUserAccountId(
            UUID id,
            UUID userAccountId
    );

    List<UserNotification> findAllByUserAccountIdAndReadAtIsNull(
            UUID userAccountId
    );

    boolean existsByUserAccountIdAndTypeAndTargetTypeAndTargetId(
            UUID userAccountId,
            String type,
            String targetType,
            String targetId
    );
}
