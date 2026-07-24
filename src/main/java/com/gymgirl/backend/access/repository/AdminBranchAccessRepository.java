package com.gymgirl.backend.access.repository;

import com.gymgirl.backend.access.entity.AdminBranchAccess;
import com.gymgirl.backend.access.entity.AdminBranchAccessId;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AdminBranchAccessRepository
        extends JpaRepository<AdminBranchAccess, AdminBranchAccessId> {

    boolean existsByIdAdminIdAndIdBranchId(UUID adminId, UUID branchId);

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
