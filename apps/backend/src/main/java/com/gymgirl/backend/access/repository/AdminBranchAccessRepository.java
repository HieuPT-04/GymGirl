package com.gymgirl.backend.access.repository;

import com.gymgirl.backend.access.entity.AdminBranchAccess;
import com.gymgirl.backend.access.entity.AdminBranchAccessId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AdminBranchAccessRepository
        extends JpaRepository<AdminBranchAccess, AdminBranchAccessId> {

    boolean existsByIdAdminIdAndIdBranchId(UUID adminId, UUID branchId);

    @Query(value = """
            SELECT access.branch_id
            FROM admin_branch_access access
            JOIN gym_branches branch ON branch.id = access.branch_id
            WHERE access.admin_id = :adminId
              AND branch.status = 'ACTIVE'
            """, nativeQuery = true)
    List<UUID> findActiveBranchIdsByAdminId(@Param("adminId") UUID adminId);

    @Query(value = """
            SELECT access.admin_id
            FROM admin_branch_access access
            JOIN user_accounts account ON account.id = access.admin_id
            JOIN user_roles user_role ON user_role.user_id = account.id
            JOIN roles role ON role.id = user_role.role_id
            WHERE access.branch_id = :branchId
              AND account.status = 'ACTIVE'
              AND role.code = 'ADMIN'
            """, nativeQuery = true)
    List<UUID> findActiveAdminIdsByBranchId(
            @Param("branchId") UUID branchId
    );

    @Query(
            value = """
                    SELECT EXISTS (
                        SELECT 1
                        FROM gym_branches
                        WHERE id = :branchId
                          AND status = 'ACTIVE'
                    )
                    """,
            nativeQuery = true
    )
    boolean isActiveBranch(@Param("branchId") UUID branchId);
}
