package com.gymgirl.backend.auth.controller;

import com.gymgirl.backend.auth.dto.response.UserPresenceResponse;
import com.gymgirl.backend.auth.service.UserPresenceService;
import com.gymgirl.backend.common.api.ApiResponse;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/users/presence")
@RequiredArgsConstructor
public class UserPresenceController {

    private final UserPresenceService userPresenceService;

    @PostMapping("/heartbeat")
    public ApiResponse<UserPresenceResponse> heartbeat(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ApiResponse.success(userPresenceService.heartbeat(UUID.fromString(jwt.getSubject())));
    }

    @PostMapping("/offline")
    public ApiResponse<UserPresenceResponse> offline(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ApiResponse.success(userPresenceService.offline(UUID.fromString(jwt.getSubject())));
    }

    @GetMapping("/{userId}")
    public ApiResponse<UserPresenceResponse> get(@PathVariable UUID userId) {
        return ApiResponse.success(userPresenceService.get(userId));
    }
}
