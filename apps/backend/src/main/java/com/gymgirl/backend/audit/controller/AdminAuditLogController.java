package com.gymgirl.backend.audit.controller;

import com.gymgirl.backend.audit.dto.response.AuditLogResponse;
import com.gymgirl.backend.audit.service.AuditLogQueryService;
import com.gymgirl.backend.common.api.ApiResponse;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin/audit-logs")
@RequiredArgsConstructor
public class AdminAuditLogController {

    private final AuditLogQueryService auditLogQueryService;

    @GetMapping
    public ApiResponse<List<AuditLogResponse>> list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam UUID branchId
    ) {
        return ApiResponse.success(auditLogQueryService.list(
                UUID.fromString(jwt.getSubject()),
                branchId
        ));
    }
}
