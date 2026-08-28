package com.gymgirl.backend.admin.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.entity.AdminBranchAccess;
import com.gymgirl.backend.access.entity.AdminBranchAccessId;
import com.gymgirl.backend.access.entity.AdminPermission;
import com.gymgirl.backend.access.entity.AdminPermissionId;
import com.gymgirl.backend.access.entity.Permission;
import com.gymgirl.backend.access.model.PermissionCode;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.repository.AdminBranchAccessRepository;
import com.gymgirl.backend.access.repository.AdminPermissionRepository;
import com.gymgirl.backend.access.repository.PermissionRepository;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.admin.dto.request.CreateAdminRequest;
import com.gymgirl.backend.admin.dto.response.AdminResponse;
import com.gymgirl.backend.admin.mapper.AdminMapper;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.auth.entity.Role;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.repository.RoleRepository;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import com.gymgirl.backend.branch.repository.GymBranchRepository;
import com.gymgirl.backend.branch.model.BranchStatus;
import com.gymgirl.backend.common.util.PhoneNormalizer;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.room.services.AdminDirectChatService;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminManagementService {

    private final UserAccountRepository userAccountRepository;
    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final AdminPermissionRepository adminPermissionRepository;
    private final AdminBranchAccessRepository adminBranchAccessRepository;
    private final GymBranchRepository gymBranchRepository;
    private final AccessControlService accessControlService;
    private final AdminMapper adminMapper;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private final AdminDirectChatService adminDirectChatService;

    @Transactional
    public AdminResponse create(UUID actorId, CreateAdminRequest request) {
        accessControlService.requirePermission(actorId, PermissionCode.MANAGE_ADMINS);
        requireAssignablePermissions(actorId, request.permissions());
        requireAssignableBranches(actorId, request.branchIds());

        String phone = PhoneNormalizer.normalizeVietnamesePhone(request.phone());
        if (userAccountRepository.existsByNormalizedPhone(phone)) {
            throw new AppException(ErrorCode.PHONE_ALREADY_REGISTERED);
        }

        Role adminRole = roleRepository.findByCode(RoleCode.ADMIN.name())
                .orElseThrow(() -> new IllegalStateException("ADMIN role is not configured"));
        UserAccount account = new UserAccount(UUID.randomUUID(), phone, adminRole);
        UserAccount savedAccount = userAccountRepository.save(account);
        assignBranches(savedAccount.getId(), request.branchIds());
        assignPermissions(savedAccount.getId(), request.permissions());
        adminDirectChatService.ensureDefaultAdminRooms(savedAccount.getId());

        AdminResponse response = adminMapper.toResponse(
                savedAccount,
                Set.copyOf(request.branchIds()),
                Set.copyOf(request.permissions())
        );
        appendAudit(actorId, null, "ADMIN_CREATED", savedAccount.getId(), response);
        appendAudit(
                actorId,
                null,
                "ADMIN_PERMISSIONS_ASSIGNED",
                savedAccount.getId(),
                request.permissions()
        );
        request.branchIds().forEach(branchId -> appendAudit(
                actorId,
                branchId,
                "ADMIN_BRANCH_ACCESS_ASSIGNED",
                savedAccount.getId(),
                branchId
        ));
        return response;
    }

    private void requireAssignablePermissions(
            UUID actorId,
            Set<PermissionCode> requestedPermissions
    ) {
        Set<String> actorPermissions =
                adminPermissionRepository.findPermissionCodesByAdminId(actorId);
        boolean containsAll = requestedPermissions.stream()
                .map(Enum::name)
                .allMatch(actorPermissions::contains);
        if (!containsAll) {
            throw new AppException(ErrorCode.ADMIN_PERMISSION_ESCALATION_DENIED);
        }
    }

    private void requireAssignableBranches(UUID actorId, Set<UUID> branchIds) {
        long activeBranchCount = branchIds.stream()
                .filter(branchId -> gymBranchRepository.findById(branchId)
                        .map(branch -> branch.getStatus() == BranchStatus.ACTIVE)
                        .orElse(false))
                .count();
        if (activeBranchCount != branchIds.size()) {
            throw new AppException(ErrorCode.BRANCH_NOT_FOUND);
        }

        boolean canViewAll = adminPermissionRepository.hasPermission(
                actorId,
                PermissionCode.VIEW_ALL_BRANCHES.name()
        );
        if (canViewAll) {
            return;
        }
        boolean canAssignAll = branchIds.stream().allMatch(branchId ->
                adminBranchAccessRepository.existsByIdAdminIdAndIdBranchId(
                        actorId,
                        branchId
                ));
        if (!canAssignAll) {
            throw new AppException(ErrorCode.ADMIN_BRANCH_ASSIGNMENT_DENIED);
        }
    }

    private void assignBranches(UUID adminId, Set<UUID> branchIds) {
        List<AdminBranchAccess> accesses = branchIds.stream()
                .map(branchId -> new AdminBranchAccess(
                        new AdminBranchAccessId(adminId, branchId)
                ))
                .toList();
        adminBranchAccessRepository.saveAll(accesses);
    }

    private void assignPermissions(
            UUID adminId,
            Set<PermissionCode> permissionCodes
    ) {
        if (permissionCodes.isEmpty()) {
            return;
        }
        Set<String> codes = permissionCodes.stream()
                .map(Enum::name)
                .collect(Collectors.toSet());
        List<Permission> permissions = permissionRepository.findAllByCodeIn(codes);
        if (permissions.size() != codes.size()) {
            throw new IllegalStateException("System permissions are not configured");
        }
        adminPermissionRepository.saveAll(permissions.stream()
                .map(permission -> new AdminPermission(
                        new AdminPermissionId(adminId, permission.getId())
                ))
                .toList());
    }

    private void appendAudit(
            UUID actorId,
            UUID branchId,
            String action,
            UUID adminId,
            Object after
    ) {
        auditLogService.append(new AuditEvent(
                actorId,
                branchId,
                action,
                "AdminAccount",
                adminId.toString(),
                null,
                objectMapper.valueToTree(after),
                null
        ));
    }
}
