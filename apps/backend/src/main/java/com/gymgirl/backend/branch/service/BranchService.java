package com.gymgirl.backend.branch.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.model.PermissionCode;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.repository.AdminBranchAccessRepository;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.branch.dto.request.CreateBranchRequest;
import com.gymgirl.backend.branch.dto.request.UpdateBranchOperationSettingsRequest;
import com.gymgirl.backend.branch.dto.request.UpdatePackageTransferFeeRequest;
import com.gymgirl.backend.branch.dto.response.BranchOperationSettingsResponse;
import com.gymgirl.backend.branch.dto.response.BranchResponse;
import com.gymgirl.backend.branch.entity.BranchOperationSettings;
import com.gymgirl.backend.branch.entity.GymBranch;
import com.gymgirl.backend.branch.mapper.BranchMapper;
import com.gymgirl.backend.branch.repository.BranchOperationSettingsRepository;
import com.gymgirl.backend.branch.repository.GymBranchRepository;
import com.gymgirl.backend.config.properties.BookingProperties;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import java.time.Clock;
import java.time.LocalTime;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class BranchService {

    private final GymBranchRepository gymBranchRepository;
    private final AdminBranchAccessRepository adminBranchAccessRepository;
    private final AccessControlService accessControlService;
    private final BranchMapper branchMapper;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final BookingProperties bookingProperties;
    private final BranchOperationSettingsRepository operationSettingsRepository;

    @Transactional
    public BranchResponse create(UUID actorId, CreateBranchRequest request) {
        accessControlService.requirePermission(actorId, PermissionCode.MANAGE_BRANCHES);
        String code = request.code().trim().toUpperCase(Locale.ROOT);
        if (gymBranchRepository.existsByCodeIgnoreCase(code)) {
            throw new AppException(ErrorCode.BRANCH_CODE_ALREADY_EXISTS);
        }

        GymBranch branch = new GymBranch(
                UUID.randomUUID(),
                code,
                request.name().trim(),
                normalizeOptional(request.address()),
                normalizeOptional(request.phone()),
                clock.instant()
        );
        BranchResponse response = branchMapper.toResponse(gymBranchRepository.save(branch));
        auditLogService.append(new AuditEvent(
                actorId,
                branch.getId(),
                "BRANCH_CREATED",
                "GymBranch",
                branch.getId().toString(),
                null,
                objectMapper.valueToTree(response),
                null
        ));
        return response;
    }

    @Transactional(readOnly = true)
    public List<BranchResponse> listAll(UUID actorId) {
        if (!accessControlService.hasRole(actorId, RoleCode.RECEPTIONIST)) {
            accessControlService.requirePermission(actorId, PermissionCode.VIEW_ALL_BRANCHES);
            return gymBranchRepository.findAllByOrderByNameAsc().stream()
                    .map(branchMapper::toResponse)
                    .toList();
        }
        List<UUID> branchIds = adminBranchAccessRepository.findActiveBranchIdsByAdminId(actorId);
        return gymBranchRepository.findAllByOrderByNameAsc().stream()
                .filter(branch -> branchIds.contains(branch.getId()))
                .map(branchMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public BranchOperationSettingsResponse operationSettings(
            UUID actorId,
            UUID branchId
    ) {
        accessControlService.requireAdminBranchAccess(actorId, branchId);
        GymBranch branch = gymBranchRepository.findById(branchId)
                .orElseThrow(() -> new AppException(ErrorCode.BRANCH_NOT_FOUND));
        BranchOperationSettings operationSettings = operationSettingsRepository.findById(branchId)
                .orElseGet(() -> new BranchOperationSettings(branchId));
        LocalTime openingStart = operationSettings.effectiveOpeningStart(
                bookingProperties.openingStart(),
                bookingProperties.openingEnd()
        );
        LocalTime openingEnd = operationSettings.effectiveOpeningEnd(
                bookingProperties.openingStart(),
                bookingProperties.openingEnd()
        );
        return new BranchOperationSettingsResponse(
                branch.getId(),
                branch.getName(),
                branch.getPhone(),
                branch.getAddress(),
                openingStart,
                openingEnd,
                bookingProperties.lockMinutes(),
                false,
                operationSettings.isPublishAnytime(),
                operationSettings.getPublishDayOffset(),
                operationSettings.getPublishStartTime(),
                operationSettings.getPublishEndTime(),
                operationSettings.getPackageTransferFeeVnd()
        );
    }

    @Transactional
    public BranchOperationSettingsResponse updateOperationSettings(
            UUID actorId,
            UUID branchId,
            UpdateBranchOperationSettingsRequest request
    ) {
        accessControlService.requireAdminBranchAccess(actorId, branchId);
        if (!request.publishAnytime()
                && (request.publishDayOffset() == null
                || request.publishStartTime() == null
                || request.publishEndTime() == null
                || !request.publishStartTime().isBefore(request.publishEndTime()))) {
            throw new AppException(ErrorCode.INVALID_REQUEST);
        }
        if (!gymBranchRepository.existsById(branchId)) {
            throw new AppException(ErrorCode.BRANCH_NOT_FOUND);
        }
        BranchOperationSettings operationSettings = operationSettingsRepository.findById(branchId)
                .orElseGet(() -> new BranchOperationSettings(branchId));
        operationSettings.applyDefaultOpeningHours(
                bookingProperties.openingStart(),
                bookingProperties.openingEnd()
        );
        boolean validOpeningHours = isValidOpeningHours(request.openingStart(), request.openingEnd());
        LocalTime openingStart = validOpeningHours
                ? request.openingStart()
                : operationSettings.effectiveOpeningStart(
                        bookingProperties.openingStart(),
                        bookingProperties.openingEnd()
                );
        LocalTime openingEnd = validOpeningHours
                ? request.openingEnd()
                : operationSettings.effectiveOpeningEnd(
                        bookingProperties.openingStart(),
                        bookingProperties.openingEnd()
                );
        operationSettings.updateOpeningHours(
                openingStart,
                openingEnd,
                clock.instant()
        );
        operationSettings.updatePublishWindow(
                request.publishAnytime(),
                request.publishDayOffset(),
                request.publishStartTime(),
                request.publishEndTime(),
                clock.instant()
        );
        operationSettings.updatePackageTransferFee(
                request.packageTransferFeeVnd() == null
                        ? operationSettings.getPackageTransferFeeVnd()
                        : request.packageTransferFeeVnd(),
                clock.instant()
        );
        operationSettingsRepository.save(operationSettings);
        return operationSettings(actorId, branchId);
    }

    @Transactional
    public BranchOperationSettingsResponse updatePackageTransferFee(
            UUID actorId,
            UUID branchId,
            UpdatePackageTransferFeeRequest request
    ) {
        accessControlService.requireAdminBranchAccess(actorId, branchId);
        if (!gymBranchRepository.existsById(branchId)) {
            throw new AppException(ErrorCode.BRANCH_NOT_FOUND);
        }
        BranchOperationSettings operationSettings = operationSettingsRepository.findById(branchId)
                .orElseGet(() -> new BranchOperationSettings(branchId));
        operationSettings.updatePackageTransferFee(request.packageTransferFeeVnd(), clock.instant());
        operationSettingsRepository.save(operationSettings);
        return operationSettings(actorId, branchId);
    }

    private String normalizeOptional(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private boolean isValidOpeningHours(LocalTime openingStart, LocalTime openingEnd) {
        return openingStart != null
                && openingEnd != null
                && openingStart.isBefore(openingEnd)
                && openingStart.getMinute() == 0
                && openingStart.getSecond() == 0
                && openingStart.getNano() == 0
                && openingEnd.getMinute() == 0
                && openingEnd.getSecond() == 0
                && openingEnd.getNano() == 0;
    }

}
