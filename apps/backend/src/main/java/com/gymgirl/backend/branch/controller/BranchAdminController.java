package com.gymgirl.backend.branch.controller;

import com.gymgirl.backend.branch.dto.request.CreateBranchRequest;
import com.gymgirl.backend.branch.dto.request.UpdateBranchOperationSettingsRequest;
import com.gymgirl.backend.branch.dto.request.UpdatePackageTransferFeeRequest;
import com.gymgirl.backend.branch.dto.response.BranchOperationSettingsResponse;
import com.gymgirl.backend.branch.dto.response.BranchResponse;
import com.gymgirl.backend.branch.service.BranchService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin/branches")
@RequiredArgsConstructor
public class BranchAdminController {

    private final BranchService branchService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<BranchResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateBranchRequest request
    ) {
        return ApiResponse.created(
                "Tạo chi nhánh thành công",
                branchService.create(actorId(jwt), request)
        );
    }

    @GetMapping
    public ApiResponse<List<BranchResponse>> listAll(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ApiResponse.success(branchService.listAll(actorId(jwt)));
    }

    @GetMapping("/{branchId}/operation-settings")
    public ApiResponse<BranchOperationSettingsResponse> operationSettings(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID branchId
    ) {
        return ApiResponse.success(
                branchService.operationSettings(actorId(jwt), branchId)
        );
    }

    @PutMapping("/{branchId}/operation-settings")
    public ApiResponse<BranchOperationSettingsResponse> updateOperationSettings(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID branchId,
            @Valid @RequestBody UpdateBranchOperationSettingsRequest request
    ) {
        return ApiResponse.success(
                branchService.updateOperationSettings(actorId(jwt), branchId, request)
        );
    }

    @PatchMapping("/{branchId}/operation-settings/package-transfer-fee")
    public ApiResponse<BranchOperationSettingsResponse> updatePackageTransferFee(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID branchId,
            @Valid @RequestBody UpdatePackageTransferFeeRequest request
    ) {
        return ApiResponse.success(
                branchService.updatePackageTransferFee(actorId(jwt), branchId, request)
        );
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
