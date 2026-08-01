package com.gymgirl.backend.access.repository;

import com.gymgirl.backend.access.entity.AdminPermission;
import com.gymgirl.backend.access.entity.AdminPermissionId;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;

public interface AdminPermissionRepository
        extends JpaRepository<AdminPermission, AdminPermissionId> {

    @Query(
            value = """
                    SELECT EXISTS (
                        SELECT 1
                        FROM admin_permissions access
                        JOIN permissions permission ON permission.id = access.permission_id
                        WHERE access.admin_id = :adminId
                          AND permission.code = :permissionCode
                    )
                    """,
            nativeQuery = true
    )
    boolean hasPermission(
            @Param("adminId") UUID adminId,
            @Param("permissionCode") String permissionCode
    );

    @Query(value = """
            SELECT permission.code
            FROM admin_permissions access
            JOIN permissions permission ON permission.id = access.permission_id
            WHERE access.admin_id = :adminId
            """, nativeQuery = true)
    Set<String> findPermissionCodesByAdminId(@Param("adminId") UUID adminId);
}
