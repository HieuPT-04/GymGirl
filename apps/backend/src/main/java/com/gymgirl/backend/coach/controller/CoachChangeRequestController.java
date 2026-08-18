package com.gymgirl.backend.coach.controller;

import com.gymgirl.backend.coach.dto.request.CreateCoachChangeRequest;
import com.gymgirl.backend.coach.dto.response.CoachChangeRequestResponse;
import com.gymgirl.backend.coach.service.CoachChangeRequestService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/me/coach/change-requests")
@RequiredArgsConstructor
public class CoachChangeRequestController {

    private final CoachChangeRequestService service;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CoachChangeRequestResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateCoachChangeRequest request
    ) {
        return ApiResponse.created(
                "Đã gửi yêu cầu cho Admin",
                service.create(UUID.fromString(jwt.getSubject()), request)
        );
    }

    @GetMapping
    public ApiResponse<List<CoachChangeRequestResponse>> mine(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ApiResponse.success(
                service.mine(UUID.fromString(jwt.getSubject()))
        );
    }
}
