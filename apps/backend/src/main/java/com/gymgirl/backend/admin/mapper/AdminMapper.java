package com.gymgirl.backend.admin.mapper;

import com.gymgirl.backend.access.model.PermissionCode;
import com.gymgirl.backend.admin.dto.response.AdminResponse;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.common.mapper.CentralMapperConfig;
import java.util.Set;
import java.util.UUID;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(config = CentralMapperConfig.class)
public interface AdminMapper {

    @Mapping(target = "id", source = "account.id")
    @Mapping(target = "phone", source = "account.normalizedPhone")
    @Mapping(target = "status", source = "account.status")
    @Mapping(target = "role", source = "role")
    @Mapping(target = "branchIds", source = "branchIds")
    @Mapping(target = "permissions", source = "permissions")
    AdminResponse toResponse(
            UserAccount account,
            com.gymgirl.backend.access.model.RoleCode role,
            Set<UUID> branchIds,
            Set<PermissionCode> permissions
    );
}
