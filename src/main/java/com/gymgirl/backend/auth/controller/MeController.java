package com.gymgirl.backend.auth.controller;

import com.gymgirl.backend.auth.dto.response.MeResponse;
import com.gymgirl.backend.auth.service.AuthService;
import com.gymgirl.backend.common.api.ApiResponse;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/me")
@RequiredArgsConstructor
public class MeController {

    private final AuthService authService;

    @GetMapping
    public ApiResponse<MeResponse> getMe(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.success(authService.getMe(UUID.fromString(jwt.getSubject())));
    }
}
