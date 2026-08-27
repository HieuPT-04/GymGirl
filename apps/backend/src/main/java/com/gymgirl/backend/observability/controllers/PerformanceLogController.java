package com.gymgirl.backend.observability.controllers;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.observability.entities.PerformanceLog;
import com.gymgirl.backend.observability.services.PerformanceLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/admin/performance-logs")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class PerformanceLogController {

    private final PerformanceLogService performanceLogService;

    @GetMapping
    public ApiResponse<Page<PerformanceLog>> getSlowMethods(
            @RequestParam(defaultValue = "500") long minDurationMs,
            @RequestParam(required = false) String severity,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable
    ) {
        return ApiResponse.success(
                performanceLogService.getSlowMethods(minDurationMs, severity, search, pageable)
        );
    }

    @GetMapping("/severity/{severity}")
    public ApiResponse<Page<PerformanceLog>> getBySeverity(
            @PathVariable String severity,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable
    ) {
        return ApiResponse.success(
                performanceLogService.getBySeverity(severity.toUpperCase(), pageable)
        );
    }
}
