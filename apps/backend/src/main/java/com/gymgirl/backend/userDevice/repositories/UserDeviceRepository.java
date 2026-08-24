package com.gymgirl.backend.userDevice.repositories;


import com.gymgirl.backend.userDevice.entity.UserDevice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserDeviceRepository extends JpaRepository<UserDevice, UUID> {

    Optional<UserDevice> findByFcmToken(String fcmToken);

    List<UserDevice> findAllByUserAccountIdAndActiveTrue(UUID userAccountId);
}