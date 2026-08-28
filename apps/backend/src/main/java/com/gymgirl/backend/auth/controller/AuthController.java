package com.gymgirl.backend.auth.controller;

import com.gymgirl.backend.auth.dto.request.ChangePasswordRequest;
import com.gymgirl.backend.auth.dto.request.LoginRequest;
import com.gymgirl.backend.auth.dto.request.LogoutRequest;
import com.gymgirl.backend.auth.dto.request.RefreshTokenRequest;
import com.gymgirl.backend.auth.dto.response.TokenResponse;
import com.gymgirl.backend.auth.service.AuthService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/login")
    public ApiResponse<TokenResponse> login(@Valid @RequestBody LoginRequest request) {
        return ApiResponse.success("Đăng nhập thành công", authService.login(request));
    }

    @PostMapping("/password/change")
    public ApiResponse<Void> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        authService.changePassword(UUID.fromString(jwt.getSubject()), request);
        return ApiResponse.success("Đã đổi mật khẩu", null);
    }

    @PostMapping("/refresh")
    public ApiResponse<TokenResponse> refresh(@Valid @RequestBody RefreshTokenRequest request) {
        return ApiResponse.success("Làm mới phiên đăng nhập thành công", authService.refresh(request));
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(
            @Valid @RequestBody LogoutRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        authService.logout(request.refreshToken(), UUID.fromString(jwt.getSubject()));
        return ApiResponse.success("Đăng xuất thành công", null);
    }

    @PostMapping("/logout-all")
    public ApiResponse<Void> logoutAll(@AuthenticationPrincipal Jwt jwt) {
        authService.logoutAll(UUID.fromString(jwt.getSubject()));
        return ApiResponse.success("Đã đăng xuất khỏi tất cả thiết bị", null);
    }
}
