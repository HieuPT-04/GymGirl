package com.gymgirl.backend.userDevice.service;

import com.gymgirl.backend.userDevice.entity.UserDevice;
import com.gymgirl.backend.userDevice.repositories.UserDeviceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
@Service
@RequiredArgsConstructor
public class UserDeviceService {

    private final UserDeviceRepository repository;

    @Transactional
    public void register(
            UUID userAccountId,
            String fcmToken,
            String platform
    ) {
        Instant now = Instant.now();

        UserDevice device = repository.findByFcmToken(fcmToken)
                .map(existing -> {
                    existing.setUserAccountId(userAccountId);
                    existing.setPlatform(platform);
                    existing.setActive(true);
                    existing.setLastSeenAt(now);
                    existing.setUpdatedAt(now);
                    return existing;
                })
                .orElseGet(() -> UserDevice.builder()
                        .id(UUID.randomUUID())
                        .userAccountId(userAccountId)
                        .fcmToken(fcmToken)
                        .platform(platform)
                        .active(true)
                        .lastSeenAt(now)
                        .createdAt(now)
                        .updatedAt(now)
                        .build());

        repository.save(device);
    }

    @Transactional
    public void deregister(
            UUID userAccountId,
            String fcmToken
    ) {
        repository.findByFcmToken(fcmToken)
                .filter(device ->
                        device.getUserAccountId().equals(userAccountId)
                )
                .ifPresent(device -> {
                    device.setActive(false);
                    device.setUpdatedAt(Instant.now());
                });
    }

    @Transactional(readOnly = true)
    public List<UserDevice> findActiveDevices(UUID userAccountId) {
        return repository
                .findAllByUserAccountIdAndActiveTrue(userAccountId);
    }

    @Transactional
    public void deactivateToken(String fcmToken) {
        repository.deactivateToken(fcmToken, Instant.now());
    }
}
