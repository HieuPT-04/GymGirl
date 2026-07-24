package com.gymgirl.backend.admin.dto.response;

import com.gymgirl.backend.access.model.PermissionCode;
import java.util.Set;
import java.util.UUID;

public record AdminResponse(
        UUID id,
        String phone,
        Set<UUID> branchIds,
        Set<PermissionCode> permissions,
        String status
) {
}
