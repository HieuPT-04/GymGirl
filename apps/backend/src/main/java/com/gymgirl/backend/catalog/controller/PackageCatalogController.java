package com.gymgirl.backend.catalog.controller;

import com.gymgirl.backend.catalog.dto.request.UpsertPackagePlanRequest;
import com.gymgirl.backend.catalog.dto.response.PackagePlanResponse;
import com.gymgirl.backend.catalog.service.PackageCatalogService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/package-plans")
@RequiredArgsConstructor
public class PackageCatalogController {

    private final PackageCatalogService packageCatalogService;

    @GetMapping
    public ApiResponse<List<PackagePlanResponse>> listActive() {
        return ApiResponse.success(packageCatalogService.listActive());
    }

    @GetMapping("/{packagePlanId}")
    public ApiResponse<PackagePlanResponse> getActive(
            @PathVariable UUID packagePlanId
    ) {
        return ApiResponse.success(packageCatalogService.getActive(packagePlanId));
    }

    @GetMapping("/admin")
    public ApiResponse<List<PackagePlanResponse>> listAllForAdmin() {
        return ApiResponse.success(packageCatalogService.listAllForAdmin());
    }

    @PostMapping("/admin")
    public ApiResponse<PackagePlanResponse> create(
            @Valid @org.springframework.web.bind.annotation.RequestBody UpsertPackagePlanRequest request
    ) {
        return ApiResponse.success(packageCatalogService.create(request));
    }

    @PutMapping("/admin/{packagePlanId}")
    public ApiResponse<PackagePlanResponse> update(
            @PathVariable UUID packagePlanId,
            @Valid @org.springframework.web.bind.annotation.RequestBody UpsertPackagePlanRequest request
    ) {
        return ApiResponse.success(packageCatalogService.update(packagePlanId, request));
    }

    @DeleteMapping("/admin/{packagePlanId}")
    public ApiResponse<Void> deactivate(@PathVariable UUID packagePlanId) {
        packageCatalogService.deactivate(packagePlanId);
        return ApiResponse.success(null);
    }
}
