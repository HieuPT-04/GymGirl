package com.gymgirl.backend.notification.service;

import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.notification.dto.response.UserNotificationResponse;
import com.gymgirl.backend.notification.entity.UserNotification;
import com.gymgirl.backend.notification.repository.UserNotificationRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserNotificationService {

    private final UserNotificationRepository repository;
    private final Clock clock;

    @Transactional
    public void create(
            UUID userAccountId,
            UUID branchId,
            String type,
            String title,
            String body,
            String targetType,
            String targetId
    ) {
        repository.save(new UserNotification(
                UUID.randomUUID(),
                userAccountId,
                branchId,
                type,
                title,
                body,
                targetType,
                targetId,
                clock.instant()
        ));
    }

    @Transactional
    public void createIfAbsent(
            UUID userAccountId,
            UUID branchId,
            String type,
            String title,
            String body,
            String targetType,
            String targetId
    ) {
        if (targetType != null
                && targetId != null
                && repository.existsByUserAccountIdAndTypeAndTargetTypeAndTargetId(
                        userAccountId,
                        type,
                        targetType,
                        targetId
                )) {
            return;
        }
        create(userAccountId, branchId, type, title, body, targetType, targetId);
    }

    @Transactional(readOnly = true)
    public List<UserNotificationResponse> mine(UUID actorId) {
        return repository.findTop50ByUserAccountIdOrderByCreatedAtDesc(actorId)
                .stream()
                .map(this::response)
                .toList();
    }

    @Transactional
    public UserNotificationResponse markRead(UUID actorId, UUID id) {
        UserNotification notification = repository
                .findByIdAndUserAccountId(id, actorId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.NOTIFICATION_NOT_FOUND
                ));
        notification.markRead(clock.instant());
        return response(notification);
    }

    @Transactional
    public void markAllRead(UUID actorId) {
        Instant now = clock.instant();
        repository.findAllByUserAccountIdAndReadAtIsNull(actorId)
                .forEach(notification -> notification.markRead(now));
    }

    private UserNotificationResponse response(UserNotification notification) {
        return new UserNotificationResponse(
                notification.getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getBody(),
                notification.getTargetType(),
                notification.getTargetId(),
                notification.getReadAt(),
                notification.getCreatedAt()
        );
    }
}
