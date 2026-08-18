package com.gymgirl.backend.admin.dto.request;

import com.gymgirl.backend.access.model.PermissionCode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Set;
import java.util.UUID;

public record CreateAdminRequest(
        @NotBlank String phone,
        @NotEmpty Set<@NotNull UUID> branchIds,
        @NotNull @Size(max = 3) Set<@NotNull PermissionCode> permissions
) {
}
