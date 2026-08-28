package com.gymgirl.backend.auth.repository;

import com.gymgirl.backend.auth.entity.UserAccount;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface UserAccountRepository extends JpaRepository<UserAccount, UUID> {

    Optional<UserAccount> findByNormalizedPhone(String normalizedPhone);

    boolean existsByNormalizedPhone(String normalizedPhone);

    boolean existsByIdAndRolesCode(UUID id, String roleCode);

    List<UserAccount> findAllByRolesCodeAndStatus(String roleCode, String status);

    @Query("""
            SELECT DISTINCT account
            FROM UserAccount account
            JOIN account.roles role
            WHERE account.status = 'ACTIVE'
              AND role.code IN :roleCodes
            """)
    List<UserAccount> findAllActiveByRoleCodes(List<String> roleCodes);

    @Query("""
            SELECT DISTINCT account
            FROM UserAccount account
            JOIN account.roles role
            WHERE account.status = 'ACTIVE'
              AND NOT EXISTS (
                  SELECT adminRole.id
                  FROM UserAccount sameAccount
                  JOIN sameAccount.roles adminRole
                  WHERE sameAccount.id = account.id
                    AND adminRole.code IN ('ADMIN', 'RECEPTIONIST')
              )
            """)
    List<UserAccount> findAllActiveNonAdminAccounts();
}
