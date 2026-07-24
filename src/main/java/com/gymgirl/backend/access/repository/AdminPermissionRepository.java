package com.gymgirl.backend.access.repository;

import com.gymgirl.backend.auth.entity.UserAccount;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

public interface AdminPermissionRepository extends Repository<UserAccount, UUID> {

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
}
