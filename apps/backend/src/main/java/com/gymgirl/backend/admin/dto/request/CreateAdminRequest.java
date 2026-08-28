package com.gymgirl.backend.admin.dto.request;

import com.gymgirl.backend.access.model.PermissionCode;
import com.gymgirl.backend.access.model.RoleCode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Set;
import java.util.UUID;

public record CreateAdminRequest(
        @NotBlank String phone,
        @NotEmpty Set<@NotNull UUID> branchIds,
        RoleCode role,
        @NotNull @Size(max = 3) Set<@NotNull PermissionCode> permissions
) {
}
