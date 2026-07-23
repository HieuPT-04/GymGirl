package com.gymgirl.backend.auth.repository;

import com.gymgirl.backend.auth.entity.UserAccount;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserAccountRepository extends JpaRepository<UserAccount, UUID> {

    Optional<UserAccount> findByNormalizedPhone(String normalizedPhone);

    boolean existsByNormalizedPhone(String normalizedPhone);

    boolean existsByIdAndRolesCode(UUID id, String roleCode);
}
