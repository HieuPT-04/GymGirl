package com.gymgirl.backend.catalog.controller;

import com.gymgirl.backend.catalog.dto.response.PackagePlanResponse;
import com.gymgirl.backend.catalog.service.PackageCatalogService;
import com.gymgirl.backend.common.api.ApiResponse;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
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
}
