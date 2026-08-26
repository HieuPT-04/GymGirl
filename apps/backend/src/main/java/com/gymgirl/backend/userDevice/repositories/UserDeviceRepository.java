package com.gymgirl.backend.userDevice.repositories;


import com.gymgirl.backend.userDevice.entity.UserDevice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserDeviceRepository extends JpaRepository<UserDevice, UUID> {

    Optional<UserDevice> findByFcmToken(String fcmToken);

    List<UserDevice> findAllByUserAccountIdAndActiveTrue(UUID userAccountId);

    @Modifying
    @Query("""
            update UserDevice device
            set device.active = false,
                device.updatedAt = :now
            where device.fcmToken = :fcmToken
            """)
    int deactivateToken(
            @Param("fcmToken") String fcmToken,
            @Param("now") Instant now
    );
}
