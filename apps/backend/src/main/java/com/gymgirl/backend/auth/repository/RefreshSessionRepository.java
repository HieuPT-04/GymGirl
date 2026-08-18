package com.gymgirl.backend.auth.repository;

import com.gymgirl.backend.auth.entity.RefreshSession;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RefreshSessionRepository extends JpaRepository<RefreshSession, UUID> {

    List<RefreshSession> findAllByUserIdAndRevokedAtIsNull(UUID userId);
}
