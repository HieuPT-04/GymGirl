package com.gymgirl.backend.observability.controllers;

import com.gymgirl.backend.observability.entities.PerformanceLog;
import com.gymgirl.backend.observability.services.PerformanceLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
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
    public Page<PerformanceLog> getSlowMethods(
            @RequestParam(defaultValue = "500")
            long minDurationMs,

            @PageableDefault(
                    size = 20,
                    sort = "createdAt"
            )
            Pageable pageable
    ) {
        return performanceLogService.getSlowMethods(
                minDurationMs,
                pageable
        );
    }

    @GetMapping("/severity/{severity}")
    public Page<PerformanceLog> getBySeverity(
            @PathVariable String severity,
            @PageableDefault(
                    size = 20,
                    sort = "createdAt"
            )
            Pageable pageable
    ) {
        return performanceLogService.getBySeverity(
                severity.toUpperCase(),
                pageable
        );
    }
}