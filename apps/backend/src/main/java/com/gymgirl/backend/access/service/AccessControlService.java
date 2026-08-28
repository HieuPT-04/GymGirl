package com.gymgirl.backend.access.service;

import com.gymgirl.backend.access.model.PermissionCode;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.repository.AdminBranchAccessRepository;
import com.gymgirl.backend.access.repository.AdminPermissionRepository;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AccessControlService {

    private final UserAccountRepository userAccountRepository;
    private final AdminPermissionRepository adminPermissionRepository;
    private final AdminBranchAccessRepository adminBranchAccessRepository;

    @Transactional(readOnly = true)
    public void requireUserSelf(UUID actorId, UUID resourceOwnerId) {
        requireRole(actorId, RoleCode.USER);
        if (!actorId.equals(resourceOwnerId)) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }
    }

    @Transactional(readOnly = true)
    public void requireAssignedTrainer(UUID actorId, UUID assignedTrainerId) {
        requireRole(actorId, RoleCode.PT);
        if (!actorId.equals(assignedTrainerId)) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }
    }

    @Transactional(readOnly = true)
    public void requireRole(UUID actorId, RoleCode role) {
        if (!userAccountRepository.existsByIdAndRolesCode(actorId, role.name())) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }
    }

    public boolean hasRole(UUID actorId, RoleCode role) {
        return userAccountRepository.existsByIdAndRolesCode(actorId, role.name());
    }

    @Transactional(readOnly = true)
    public void requirePermission(UUID actorId, PermissionCode permission) {
        requireRole(actorId, RoleCode.ADMIN);
        if (!adminPermissionRepository.hasPermission(actorId, permission.name())) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }
    }

    @Transactional(readOnly = true)
    public void requireAdminBranchAccess(UUID actorId, UUID branchId) {
        boolean isAdmin = hasRole(actorId, RoleCode.ADMIN);
        boolean isReceptionist = hasRole(actorId, RoleCode.RECEPTIONIST);
        if (!isAdmin && !isReceptionist) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }
        if (!adminBranchAccessRepository.isActiveBranch(branchId)) {
            throw new AppException(ErrorCode.BRANCH_NOT_FOUND);
        }

        boolean canViewAll = adminPermissionRepository.hasPermission(
                actorId,
                PermissionCode.VIEW_ALL_BRANCHES.name()
        );
        if (isReceptionist) {
            canViewAll = false;
        }
        boolean assignedToBranch =
                adminBranchAccessRepository.existsByIdAdminIdAndIdBranchId(
                        actorId,
                        branchId
                );
        if (!canViewAll && !assignedToBranch) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }
    }
}
