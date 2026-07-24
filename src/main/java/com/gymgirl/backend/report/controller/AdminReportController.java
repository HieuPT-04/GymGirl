package com.gymgirl.backend.report.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.report.dto.response.AdminReportResponse;
import com.gymgirl.backend.report.dto.response.ReportSourceRow;
import com.gymgirl.backend.report.model.ReportSource;
import com.gymgirl.backend.report.service.AdminReportService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/admin/reports")
@RequiredArgsConstructor
public class AdminReportController {

    private final AdminReportService adminReportService;

    @GetMapping
    public ApiResponse<AdminReportResponse> summary(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam UUID branchId,
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID coachId,
            @RequestParam(required = false) String planCode
    ) {
        return ApiResponse.success(adminReportService.summary(
                actorId(jwt),
                branchId,
                from,
                to,
                coachId,
                planCode
        ));
    }

    @GetMapping("/drill-down")
    public ApiResponse<List<ReportSourceRow>> drillDown(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam UUID branchId,
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID coachId,
            @RequestParam(required = false) String planCode,
            @RequestParam ReportSource source,
            @RequestParam(defaultValue = "50") @Min(1) @Max(100) int limit
    ) {
        return ApiResponse.success(adminReportService.drillDown(
                actorId(jwt),
                branchId,
                from,
                to,
                coachId,
                planCode,
                source,
                limit
        ));
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
