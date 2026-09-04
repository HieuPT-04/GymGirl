package com.gymgirl.backend.admin.controller;

import com.gymgirl.backend.admin.dto.request.CreateAdminRequest;
import com.gymgirl.backend.admin.dto.response.AdminResponse;
import com.gymgirl.backend.admin.service.AdminManagementService;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin/accounts")
@RequiredArgsConstructor
public class AdminManagementController {

    private final AdminManagementService adminManagementService;

    @GetMapping
    public ApiResponse<List<AdminResponse>> list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) RoleCode role
    ) {
        return ApiResponse.success(adminManagementService.list(actorId(jwt), role));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<AdminResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateAdminRequest request
    ) {
        return ApiResponse.created(
                "Tạo Admin thành công",
                adminManagementService.create(actorId(jwt), request)
        );
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
