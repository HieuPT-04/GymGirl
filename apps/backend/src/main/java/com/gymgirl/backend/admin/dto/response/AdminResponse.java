package com.gymgirl.backend.admin.dto.response;

import com.gymgirl.backend.access.model.PermissionCode;
import com.gymgirl.backend.access.model.RoleCode;
import java.util.Set;
import java.util.UUID;

public record AdminResponse(
        UUID id,
        String phone,
        RoleCode role,
        Set<UUID> branchIds,
        Set<PermissionCode> permissions,
        String status
) {
}
