package com.gymgirl.backend.coach.controller;

import com.gymgirl.backend.coach.dto.request.ReviewCoachChangeRequest;
import com.gymgirl.backend.coach.dto.response.CoachChangeRequestResponse;
import com.gymgirl.backend.coach.service.CoachChangeRequestService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import java.util.List;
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
@RequestMapping("/admin/coach-change-requests")
@RequiredArgsConstructor
public class AdminCoachChangeRequestController {

    private final CoachChangeRequestService service;

    @GetMapping
    public ApiResponse<List<CoachChangeRequestResponse>> list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam UUID branchId
    ) {
        return ApiResponse.success(service.list(
                UUID.fromString(jwt.getSubject()),
                branchId
        ));
    }

    @PostMapping("/{requestId}/review")
    public ApiResponse<CoachChangeRequestResponse> review(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID requestId,
            @Valid @RequestBody ReviewCoachChangeRequest request
    ) {
        return ApiResponse.success(
                "Đã xử lý yêu cầu của PT",
                service.review(
                        UUID.fromString(jwt.getSubject()),
                        requestId,
                        request.decision(),
                        request.reason()
                )
        );
    }
}
