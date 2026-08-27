package com.gymgirl.backend.retention.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.retention.dto.CustomerFollowUpRequest;
import com.gymgirl.backend.retention.dto.CustomerFollowUpResponse;
import com.gymgirl.backend.retention.dto.RetentionCaseResponse;
import com.gymgirl.backend.retention.dto.RetentionDashboardResponse;
import com.gymgirl.backend.retention.service.RetentionService;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin/crm/retention")
@RequiredArgsConstructor
public class AdminRetentionController {

    private final RetentionService retentionService;

    @GetMapping
    public ApiResponse<RetentionDashboardResponse> dashboard(
            @RequestParam UUID branchId
    ) {
        return ApiResponse.success(retentionService.dashboard(branchId));
    }

    @GetMapping("/{caseId}")
    public ApiResponse<RetentionCaseResponse> detail(
            @PathVariable UUID caseId
    ) {
        return ApiResponse.success(retentionService.detail(caseId));
    }

    @PostMapping("/{caseId}/follow-ups")
    public ApiResponse<CustomerFollowUpResponse> followUp(
            @PathVariable UUID caseId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody CustomerFollowUpRequest request
    ) {
        return ApiResponse.success(
                retentionService.createFollowUp(
                        caseId,
                        UUID.fromString(jwt.getSubject()),
                        request
                )
        );
    }
}
